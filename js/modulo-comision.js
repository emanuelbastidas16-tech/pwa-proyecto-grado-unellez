window.ModuloComision = {
  data() {
    return {
      propuestasComision: [],
      estudianteComisionSeleccionadoId: null,
      cargandoPropuestasComision: false,
      evaluandoComisionId: null,
      observacionesComision: {},
      erroresComision: {},
      alternandoLikeId: null
    };
  },

  computed: {
    estudiantesConPropuestasComision() {
      const gruposMap = new Map();

      for (const prop of this.propuestasComision) {
        const key = prop.estudiante_id;
        if (!gruposMap.has(key)) {
          gruposMap.set(key, {
            estudiante_id: key,
            nombreCompleto: prop.estudianteNombre || 'Estudiante',
            cedula: prop.estudianteCedula || '',
            estudianteCedula: prop.estudianteCedula || '',
            codigoSeccion: prop.codigoSeccion || '',
            propuestas: []
          });
        }
        gruposMap.get(key).propuestas.push(prop);
      }

      return Array.from(gruposMap.values());
    }
  },

  methods: {
    seleccionarEstudianteComision(estudianteId) {
      this.estudianteComisionSeleccionadoId =
        this.estudianteComisionSeleccionadoId === estudianteId ? null : estudianteId;
    },

    async cargarPropuestasComision(silencioso = false) {
      if (!silencioso) {
        this.cargandoPropuestasComision = true;
      }
      this.errorDocente = '';

      try {
        // 1. Resolver el ID del período académico activo
        let periodoActivoId = null;

        if (this.periodoActivoId !== undefined && this.periodoActivoId !== null) {
          periodoActivoId = Number(this.periodoActivoId);
        } else if (Array.isArray(this.periodosAcademicos) && this.periodosAcademicos.length > 0) {
          const perActivo = this.periodosAcademicos.find(p => Boolean(p.activo));
          if (perActivo) periodoActivoId = Number(perActivo.id);
        }

        if (!periodoActivoId) {
          const { data: perActivoDb, error: errPer } = await window.sbClient
            .from('periodos_academicos')
            .select('id')
            .eq('activo', true)
            .maybeSingle();

          if (errPer) {
            console.warn('No se pudo consultar el período académico activo:', errPer);
          } else if (perActivoDb?.id) {
            periodoActivoId = Number(perActivoDb.id);
          }
        }

        if (!periodoActivoId) {
          this.propuestasComision = [];
          this.estudianteComisionSeleccionadoId = null;
          return;
        }

        // 2. Cargar propuestas candidatas en segundo filtro
        const { data: propuestas, error: errProp } = await window.sbClient
          .from('propuestas')
          .select('*')
          .eq('etapa_actual', 'segundo_filtro')
          .neq('estatus', 'aprobado')
          .neq('estatus', 'aprobado_con_modificacion')
          .neq('estatus', 'rechazado')
          .order('id', { ascending: true });

        if (errProp) {
          console.error('Error consultando propuestas en comisión:', errProp);
          this.errorDocente = `No se pudieron cargar las propuestas para comisión: ${errProp.message}`;
          return;
        }

        if (!propuestas || propuestas.length === 0) {
          this.propuestasComision = [];
          this.estudianteComisionSeleccionadoId = null;
          return;
        }

        // 3. Cargar estudiantes y secciones para filtrar estrictamente por período activo
        const idsEstudiantesCandidatos = [
          ...new Set(propuestas.map(p => p.estudiante_id).filter(Boolean))
        ];

        let estudiantesData = [];
        if (idsEstudiantesCandidatos.length > 0) {
          const { data: estRows, error: errEst } = await window.sbClient
            .from('estudiantes')
            .select('id, nombre, apellido, cedula, seccion_id')
            .in('id', idsEstudiantesCandidatos);

          if (errEst) {
            console.warn('No se pudieron cargar todos los datos de estudiantes en comisión:', errEst);
          } else {
            estudiantesData = estRows || [];
          }
        }

        const idsSecciones = [...new Set(estudiantesData.map(e => e.seccion_id).filter(Boolean))];
        const mapaSecciones = {};

        if (idsSecciones.length > 0) {
          const { data: seccionesData, error: errSec } = await window.sbClient
            .from('secciones')
            .select('id, codigo_seccion, periodo_id')
            .in('id', idsSecciones);

          if (!errSec && seccionesData) {
            seccionesData.forEach(s => {
              mapaSecciones[s.id] = s;
            });
          }
        }

        const mapaEstudiantes = {};
        estudiantesData.forEach(est => {
          const secInfo = mapaSecciones[est.seccion_id];
          mapaEstudiantes[est.id] = {
            nombreCompleto: `${est.nombre || ''} ${est.apellido || ''}`.trim() || 'Estudiante',
            cedula: est.cedula || '',
            codigoSeccion: secInfo?.codigo_seccion || (est.seccion_id ? `ID ${est.seccion_id}` : ''),
            periodoId: secInfo?.periodo_id != null ? Number(secInfo.periodo_id) : null
          };
        });

        // Filtrar propuestas que pertenecen al período académico activo
        const propuestasPeriodoActivo = propuestas.filter(p => {
          const estInfo = mapaEstudiantes[p.estudiante_id];
          return estInfo && estInfo.periodoId === periodoActivoId;
        });

        if (propuestasPeriodoActivo.length === 0) {
          this.propuestasComision = [];
          this.estudianteComisionSeleccionadoId = null;
          return;
        }

        // 4. Consultar votos previos solo para las propuestas del período activo
        const idsPropuestas = propuestasPeriodoActivo.map(p => p.id);
        const mapaMiVoto = {};
        if (this.usuarioAuth?.id && idsPropuestas.length > 0) {
          const { data: misVotos } = await window.sbClient
            .from('votos_comision')
            .select('propuesta_id, voto, observacion, le_gusta')
            .eq('jurado_id', this.usuarioAuth.id)
            .in('propuesta_id', idsPropuestas);

          (misVotos || []).forEach(v => {
            mapaMiVoto[v.propuesta_id] = {
              voto: String(v.voto || '').trim().toLowerCase(),
              observacion: v.observacion || '',
              le_gusta: Boolean(v.le_gusta)
            };
          });
        }

        const propuestasVisiblesJurado = propuestasPeriodoActivo.filter(p => {
          const votoPrevio = mapaMiVoto[p.id];
          if (!votoPrevio) return true;
          return votoPrevio.voto === 'aprobar';
        });

        if (propuestasVisiblesJurado.length === 0) {
          this.propuestasComision = [];
          this.estudianteComisionSeleccionadoId = null;
          return;
        }

        const idsEstudiantesActivos = [
          ...new Set(propuestasVisiblesJurado.map(p => p.estudiante_id).filter(Boolean))
        ];

        let mapaNumero = new Map();
        if (idsEstudiantesActivos.length > 0) {
          const { data: todasDelEstudiante, error: errTodas } = await window.sbClient
            .from('propuestas')
            .select('id, estudiante_id, creado_en')
            .in('estudiante_id', idsEstudiantesActivos)
            .order('id', { ascending: true });

          if (!errTodas && todasDelEstudiante) {
            mapaNumero = this.construirNumeracionSegura(todasDelEstudiante).mapaNumero;
          }
        }

        this.propuestasComision = propuestasVisiblesJurado.map(p => {
          const estInfo = mapaEstudiantes[p.estudiante_id] || {};
          const votoPrevio = mapaMiVoto[p.id] || null;
          if (this.observacionesComision[p.id] === undefined) {
            this.observacionesComision[p.id] = votoPrevio?.observacion || p.observacion_comision || '';
          }
          return {
            ...p,
            numero_propuesta: mapaNumero.get(p.id) || 1,
            estudianteNombre: estInfo.nombreCompleto || 'Estudiante',
            estudianteCedula: estInfo.cedula || '',
            codigoSeccion: estInfo.codigoSeccion || '',
            periodo_id: estInfo.periodoId || null,
            miVoto: votoPrevio?.voto || null,
            leGusta: Boolean(votoPrevio?.le_gusta)
          };
        });

        const idsVigentesComision = new Set(this.propuestasComision.map(p => p.estudiante_id));
        if (
          this.estudianteComisionSeleccionadoId &&
          !idsVigentesComision.has(this.estudianteComisionSeleccionadoId)
        ) {
          this.estudianteComisionSeleccionadoId = null;
        }
      } finally {
        if (!silencioso) {
          this.cargandoPropuestasComision = false;
        }
      }
    },

    async alternarLikeComision(propuesta) {
      this.errorDocente = '';
      this.mensajeDocenteOk = '';

      if (!propuesta?.id || propuesta.miVoto !== 'aprobar') {
        this.errorDocente = 'Solo puedes dar "Me gusta" a una propuesta después de aprobarla.';
        return;
      }

      this.alternandoLikeId = propuesta.id;
      try {
        const { data, error } = await window.sbClient.rpc('alternar_like_propuesta', {
          p_propuesta_id: Number(propuesta.id),
          p_etapa: 'segundo_filtro'
        });

        if (error) {
          console.error('Error alternando Me gusta en comisión:', error);
          this.errorDocente = `No se pudo actualizar el "Me gusta": ${error.message}`;
          return;
        }

        const estadoActual = Boolean(data?.le_gusta);
        propuesta.leGusta = estadoActual;

        if (this.mostrarHistorialDocente) {
          await this.cargarHistorialTodosEstudiantesDocente();
        }
      } finally {
        this.alternandoLikeId = null;
      }
    },

    async evaluarPropuestaComision(propuesta, estatusFinal) {
      this.errorDocente = '';
      this.mensajeDocenteOk = '';

      const propId = propuesta?.id;
      if (propId !== undefined && propId !== null) {
        this.erroresComision[propId] = '';
      }

      if (!this.usuarioAuth?.id) {
        this.errorDocente = 'No se pudo identificar al miembro de la comisión.';
        return;
      }

      if (propuesta.miVoto) {
        this.errorDocente = 'Ya confirmaste tu voto en esta propuesta en segundo filtro y no es posible realizar otro voto.';
        return;
      }

      const obs = (this.observacionesComision[propuesta.id] || '').trim();
      const esRechazo = estatusFinal === 'rechazar' || estatusFinal === 'rechazado';
      const esModificacion = estatusFinal === 'aprobado_con_modificacion';

      if ((esRechazo || esModificacion) && !obs) {
        const mensaje = esModificacion
          ? 'Debes registrar las modificaciones solicitadas al emitir un voto de aprobación con modificación.'
          : 'Debes registrar la observación al emitir un voto de rechazo.';

        if (propId !== undefined && propId !== null) {
          this.erroresComision[propId] = mensaje;
        } else {
          this.errorDocente = mensaje;
        }

        this.$nextTick(() => {
          const el = document.getElementById(`obsComision_${propId}`);
          if (el) {
            el.focus({ preventScroll: true });
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        });
        return;
      }

      let votoEmitido = 'rechazar';
      if (estatusFinal === 'aprobado') {
        votoEmitido = 'aprobar';
      } else if (estatusFinal === 'aprobado_con_modificacion') {
        votoEmitido = 'aprobar_con_modificacion';
      }

      this.evaluandoComisionId = propuesta.id;
      try {
        const { error: errVoto } = await window.sbClient
          .from('votos_comision')
          .upsert(
            [{
              propuesta_id: propuesta.id,
              jurado_id: this.usuarioAuth.id,
              voto: votoEmitido,
              observacion: obs || null,
              le_gusta: false,
              actualizado_en: new Date().toISOString()
            }],
            { onConflict: 'propuesta_id,jurado_id' }
          );

        if (errVoto) {
          console.error('Error registrando voto de comisión:', errVoto);
          this.errorDocente = `No se pudo registrar tu voto: ${errVoto.message}`;
          return;
        }

        const { error: errResolver } = await window.sbClient.rpc(
          'resolver_votacion_comision',
          {
            p_propuesta_id: propuesta.id,
            p_periodo_id: propuesta.periodo_id || null
          }
        );

        if (errResolver) {
          console.error('Error evaluando mayoría de comisión:', errResolver);
          this.errorDocente = `Tu voto se registró, pero ocurrió un error al verificar la mayoría: ${errResolver.message}`;
          return;
        }

        propuesta.miVoto = votoEmitido;
        if (votoEmitido !== 'aprobar') {
          this.observacionesComision[propuesta.id] = '';
        }
        if (propId !== undefined && propId !== null) {
          this.erroresComision[propId] = '';
        }

        await this.cargarPropuestasComision(true);
        if (this.mostrarHistorialDocente) {
          await this.cargarHistorialTodosEstudiantesDocente();
        }
      } finally {
        this.evaluandoComisionId = null;
      }
    }
  }
};