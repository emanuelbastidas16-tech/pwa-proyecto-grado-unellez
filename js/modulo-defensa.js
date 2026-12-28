window.ModuloDefensa = {
  data() {
    return {
      panelDefensaAbierto: false,
      pantallaCompletaDefensa: false,
      seccionDefensaActivaId: null,
      cargandoDefensa: false,
      guardandoSesionDefensa: false,
      gestionandoJornadaDefensa: false,
      ultimaSesionDefensaId: null,
      votandoDefensaId: null,
      alternandoLikeDefensaId: null,
      errorDefensa: '',
      mensajeDefensaOk: '',
      sesionDefensaActiva: null,
      juradosDisponiblesDefensa: [],
      juradosHabilitadosIds: [],
      propuestaActivaDefensaId: null,
      propuestasDefensaPendientes: [],
      estudianteDefensaSeleccionadoId: null,
      votosDefensaPorPropuesta: {},
      leGustaDefensaPorPropuesta: {},
      observacionesDefensaJurado: {},
      erroresDefensaJurado: {},
      confirmacionVotoDefensa: null,
      mostrarDetalleVotosProyeccion: false,
      votosDefensaHistorialPorPropuesta: {},
      votosDefensaAbiertosPropuesta: {},
      generandoActaDefensa: false,
      canalRealtimeDefensa: null,
      timerRefrescoDefensa: null,
      listenerTeclaEscDefensa: null
    };
  },

  computed: {
    idsSeccionesDocenteDefensa() {
      if (!this.esDocenteDeSeccion || !Array.isArray(this.seccionesDocente)) {
        return [];
      }
      return this.seccionesDocente.map(s => Number(s.id)).filter(id => Number.isFinite(id));
    },
    seccionDefensaActualObj() {
      if (!this.seccionDefensaActivaId || !Array.isArray(this.seccionesDocente)) {
        return null;
      }
      return (
        this.seccionesDocente.find(s => Number(s.id) === Number(this.seccionDefensaActivaId)) ||
        null
      );
    },
    propuestasDefensaFiltradasDocente() {
      if (!this.esDocenteDeSeccion) {
        return this.propuestasDefensaPendientes;
      }

      const idsPermitidos = this.seccionDefensaActivaId
        ? [Number(this.seccionDefensaActivaId)]
        : this.idsSeccionesDocenteDefensa;

      if (!idsPermitidos.length) return [];

      return this.propuestasDefensaPendientes.filter(p =>
        idsPermitidos.includes(Number(p.seccion_id))
      );
    },
    propuestaActivaDefensaObj() {
      if (!this.propuestaActivaDefensaId) return null;

      const encontrada = this.propuestasDefensaPendientes.find(
        p => Number(p.id) === Number(this.propuestaActivaDefensaId)
      );
      if (!encontrada) return null;

      if (this.esDocenteDeSeccion) {
        const idsPermitidos = this.seccionDefensaActivaId
          ? [Number(this.seccionDefensaActivaId)]
          : this.idsSeccionesDocenteDefensa;

        if (!idsPermitidos.includes(Number(encontrada.seccion_id))) {
          return null;
        }
      }

      return encontrada;
    },
    dictamenProyeccionDefensaObj() {
      const prop = this.propuestaActivaDefensaObj;
      if (!prop) return null;

      const estatus = String(prop.estatus || '').trim().toLowerCase();
      if (estatus === 'aprobado') {
        return {
          estatus,
          titulo: 'PROPUESTA APROBADA',
          subtitulo: 'Votación de la comisión completada en defensa presencial.',
          bgColor: '#065f46',
          borderColor: '#10b981',
          textColor: '#ecfdf5',
          badgeBg: '#dcfce7',
          badgeText: '#166534'
        };
      }
      if (estatus === 'aprobado_con_modificacion') {
        return {
          estatus,
          titulo: 'PROPUESTA APROBADA CON MODIFICACIÓN',
          subtitulo: 'Votación de la comisión completada. El estudiante debe incorporar las modificaciones indicadas.',
          bgColor: '#78350f',
          borderColor: '#f59e0b',
          textColor: '#fef3c7',
          badgeBg: '#fef3c7',
          badgeText: '#92400e'
        };
      }
      if (estatus === 'rechazado') {
        return {
          estatus,
          titulo: 'PROPUESTA RECHAZADA',
          subtitulo: 'Votación de la comisión completada en defensa presencial.',
          bgColor: '#7f1d1d',
          borderColor: '#ef4444',
          textColor: '#fee2e2',
          badgeBg: '#fee2e2',
          badgeText: '#991b1b'
        };
      }
      return null;
    },
    miVotoDefensaPropuestaActiva() {
      const prop = this.propuestaActivaDefensaObj;
      const uid = this.usuarioAuth?.id;
      if (!prop || !uid) return null;
      const lista = this.votosDefensaPorPropuesta[prop.id] || [];
      const encontrado = lista.find(v => v.jurado_id === uid);
      return encontrado ? String(encontrado.voto || '').trim().toLowerCase() : null;
    },
    yaVoteDefensaPropuestaActiva() {
      return Boolean(this.miVotoDefensaPropuestaActiva);
    },
    miLikeDefensaPropuestaActiva() {
      const prop = this.propuestaActivaDefensaObj;
      if (!prop) return false;
      if (this.leGustaDefensaPorPropuesta[prop.id] !== undefined) {
        return Boolean(this.leGustaDefensaPorPropuesta[prop.id]);
      }
      const uid = this.usuarioAuth?.id;
      if (!uid) return false;
      const lista = this.votosDefensaPorPropuesta[prop.id] || [];
      const encontrado = lista.find(v => v.jurado_id === uid);
      return Boolean(encontrado?.le_gusta);
    },
    estudiantesDefensaAgrupados() {
      const mapa = new Map();

      for (const prop of this.propuestasDefensaFiltradasDocente) {
        const estId = prop.estudiante_id;
        if (!mapa.has(estId)) {
          mapa.set(estId, {
            estudiante_id: estId,
            nombreCompleto: prop.estudianteNombre || 'Estudiante',
            estudianteCedula: prop.estudianteCedula || '',
            codigoSeccion: prop.codigoSeccion || '',
            propuestas: []
          });
        }
        mapa.get(estId).propuestas.push(prop);
      }

      return Array.from(mapa.values());
    },
    juradosHabilitadosCount() {
      return this.juradosHabilitadosIds.length;
    },
    mayoriaDefensaActual() {
      const total = Math.max(1, this.juradosHabilitadosCount);
      return Math.floor(total / 2) + 1;
    },
    estoyHabilitadoEnDefensa() {
      if (!this.usuarioAuth?.id) return false;
      if (!this.juradosHabilitadosIds.length) return true;
      return this.juradosHabilitadosIds.includes(this.usuarioAuth.id);
    },
    votosPropuestaActivaCount() {
      if (!this.propuestaActivaDefensaId) return 0;
      const votos = this.votosDefensaPorPropuesta[this.propuestaActivaDefensaId] || [];
      if (!this.juradosHabilitadosIds.length) return votos.length;
      const setHab = new Set(this.juradosHabilitadosIds);
      return votos.filter(v => setHab.has(v.jurado_id)).length;
    },
    votacionDefensaCompleta() {
      if (!this.propuestaActivaDefensaObj) return false;
      if (this.dictamenProyeccionDefensaObj) return true;
      return (
        this.juradosHabilitadosCount > 0 &&
        this.votosPropuestaActivaCount >= this.juradosHabilitadosCount
      );
    },
    votosAnonimosProyeccionDefensa() {
      if (!this.votacionDefensaCompleta || !this.propuestaActivaDefensaId) {
        return [];
      }

      const votos = this.votosDefensaPorPropuesta[this.propuestaActivaDefensaId] || [];
      const setHab = new Set(this.juradosHabilitadosIds);
      const filtrados = setHab.size > 0
        ? votos.filter(v => setHab.has(v.jurado_id))
        : votos;

      const prioridad = {
        aprobar: 1,
        aprobar_con_modificacion: 2,
        rechazar: 3
      };

      const etiquetas = {
        aprobar: 'Aprobado',
        aprobar_con_modificacion: 'Aprobado con modificación',
        rechazar: 'Rechazado'
      };

      return [...filtrados]
        .sort((a, b) => (prioridad[a.voto] || 9) - (prioridad[b.voto] || 9))
        .map((v, idx) => ({
          key: `voto_anon_${idx}_${v.voto}`,
          voto: v.voto,
          etiqueta: etiquetas[v.voto] || v.voto
        }));
    }
  },

  methods: {
    limpiarContextoDefensa() {
      this.detenerSincronizacionDefensa();
      this.panelDefensaAbierto = false;
      this.pantallaCompletaDefensa = false;
      this.seccionDefensaActivaId = null;
      this.cargandoDefensa = false;
      this.guardandoSesionDefensa = false;
      this.gestionandoJornadaDefensa = false;
      this.ultimaSesionDefensaId = null;
      this.votandoDefensaId = null;
      this.alternandoLikeDefensaId = null;
      this.errorDefensa = '';
      this.mensajeDefensaOk = '';
      this.sesionDefensaActiva = null;
      this.juradosDisponiblesDefensa = [];
      this.juradosHabilitadosIds = [];
      this.propuestaActivaDefensaId = null;
      this.propuestasDefensaPendientes = [];
      this.estudianteDefensaSeleccionadoId = null;
      this.votosDefensaPorPropuesta = {};
      this.leGustaDefensaPorPropuesta = {};
      this.observacionesDefensaJurado = {};
      this.erroresDefensaJurado = {};
      this.confirmacionVotoDefensa = null;
      this.mostrarDetalleVotosProyeccion = false;
      this.votosDefensaHistorialPorPropuesta = {};
      this.votosDefensaAbiertosPropuesta = {};
      this.generandoActaDefensa = false;
    },

    propuestaLlegoADefensaPresencial(propuesta) {
      if (!propuesta) return false;
      if (String(propuesta.etapa_actual || '').trim() === 'defensa_presencial') {
        return true;
      }
      const votos = this.votosDefensaHistorialPorPropuesta[propuesta.id] || [];
      return votos.length > 0;
    },

    alternarVotosDefensaPropuesta(propuestaId) {
      if (!this.esDocenteDeSeccion) return;
      this.votosDefensaAbiertosPropuesta[propuestaId] =
        !this.votosDefensaAbiertosPropuesta[propuestaId];
    },

    alternarDetalleVotosProyeccion() {
      if (!this.votacionDefensaCompleta) return;
      this.mostrarDetalleVotosProyeccion = !this.mostrarDetalleVotosProyeccion;
    },

    resolverEstatusDesdeVotosDefensa(votos = [], estatusPropuesta = '') {
      const lista = Array.isArray(votos) ? votos : [];
      if (!lista.length) return '';

      const aprobar = lista.filter(v => v.voto === 'aprobar').length;
      const aprobarMod = lista.filter(v => v.voto === 'aprobar_con_modificacion').length;
      const rechazar = lista.filter(v => v.voto === 'rechazar').length;
      const total = lista.length;
      const mayoria = Math.floor(total / 2) + 1;
      const favorables = aprobar + aprobarMod;

      let estatusVotacion = '';
      if (favorables >= mayoria) {
        estatusVotacion = aprobarMod > 0 ? 'aprobado_con_modificacion' : 'aprobado';
      } else if (rechazar >= mayoria) {
        estatusVotacion = 'rechazado';
      }

      if (!estatusVotacion) return '';

      const limpProp = String(estatusPropuesta || '').trim().toLowerCase();
      if (['aprobado', 'aprobado_con_modificacion', 'rechazado'].includes(limpProp)) {
        return limpProp;
      }
      return estatusVotacion;
    },

    async iniciarSesionDefensaPresencial() {
      if (!this.esDocenteDeSeccion || !window.sbClient) return;
      this.errorDefensa = '';
      this.mensajeDefensaOk = '';
      this.gestionandoJornadaDefensa = true;

      try {
        const seccionRef = this.seccionDefensaActualObj || this.seccionesDocente?.[0] || null;
        const periodoReferencia = seccionRef?.periodo_id || this.periodoActivoId || null;
        const juradosIniciales = this.juradosHabilitadosIds.length
          ? this.juradosHabilitadosIds
          : null;

        const { data, error } = await window.sbClient.rpc('iniciar_sesion_defensa', {
          p_periodo_id: periodoReferencia,
          p_jurados_habilitados: juradosIniciales
        });

        if (error) {
          console.error('Error iniciando sesión de defensa presencial:', error);
          this.errorDefensa = `No se pudo iniciar la sesión de defensa presencial: ${error.message}`;
          return;
        }

        if (data) {
          this.sesionDefensaActiva = data;
          this.ultimaSesionDefensaId = data.id;
          this.propuestaActivaDefensaId = null;
          this.pantallaCompletaDefensa = false;
          this.mostrarDetalleVotosProyeccion = false;
          this.juradosHabilitadosIds = Array.isArray(data.jurados_habilitados)
            ? data.jurados_habilitados
            : [];
        }

        await this.cargarEstadoDefensaPresencial(true);
        this.mensajeDefensaOk =
          'Sesión de defensa presencial iniciada. Los registros de esta sesión comenzarán a contabilizarse desde este momento.';
      } finally {
        this.gestionandoJornadaDefensa = false;
      }
    },

    async finalizarSesionDefensaPresencial() {
      if (!this.esDocenteDeSeccion || !window.sbClient) return;
      this.errorDefensa = '';
      this.mensajeDefensaOk = '';
      this.gestionandoJornadaDefensa = true;

      try {
        const sesionObjetivoId =
          this.sesionDefensaActiva?.id || this.ultimaSesionDefensaId || null;

        const { data, error } = await window.sbClient.rpc('finalizar_sesion_defensa', {
          p_sesion_id: sesionObjetivoId
        });

        if (error) {
          console.error('Error finalizando sesión de defensa presencial:', error);
          this.errorDefensa = `No se pudo finalizar la sesión de defensa presencial: ${error.message}`;
          return;
        }

        const sesionCerrada = data || this.sesionDefensaActiva || null;
        if (sesionCerrada?.id) {
          this.ultimaSesionDefensaId = sesionCerrada.id;
        }

        this.sesionDefensaActiva = null;
        this.propuestaActivaDefensaId = null;
        this.pantallaCompletaDefensa = false;
        this.mostrarDetalleVotosProyeccion = false;

        await this.cargarEstadoDefensaPresencial(true);
        this.mensajeDefensaOk =
          'Sesión de defensa presencial finalizada. Ya puedes generar el acta PDF cuando lo desees.';
      } finally {
        this.gestionandoJornadaDefensa = false;
      }
    },

    async obtenerSesionObjetivoParaActa(sesionExplicita = null) {
      if (sesionExplicita && sesionExplicita.id) {
        return sesionExplicita;
      }

      if (this.sesionDefensaActiva && this.sesionDefensaActiva.id) {
        return this.sesionDefensaActiva;
      }

      const idBuscado = this.ultimaSesionDefensaId || null;
      if (idBuscado) {
        const { data: sesRow } = await window.sbClient
          .from('sesiones_defensa')
          .select('*')
          .eq('id', idBuscado)
          .maybeSingle();
        if (sesRow) return sesRow;
      }

      if (this.usuarioAuth?.id) {
        const { data: ultRow } = await window.sbClient
          .from('sesiones_defensa')
          .select('*')
          .eq('docente_id', this.usuarioAuth.id)
          .order('id', { ascending: false })
          .limit(1)
          .maybeSingle();
        if (ultRow) return ultRow;
      }

      return null;
    },

    async generarYDescargarActaDefensaPDF(sesionExplicita = null) {
      if (!this.esDocenteDeSeccion || !window.sbClient) return;
      this.errorDefensa = '';
      this.mensajeDefensaOk = '';

      if (!window.GeneradorActaDefensa) {
        this.errorDefensa = 'El generador de PDF no está cargado en la aplicación.';
        return;
      }

      this.generandoActaDefensa = true;
      try {
        const sesionObjetivo = await this.obtenerSesionObjetivoParaActa(sesionExplicita);
        if (!sesionObjetivo || !sesionObjetivo.id) {
          this.errorDefensa =
            'No hay una sesión de defensa presencial registrada para generar el acta. Inicia una sesión primero.';
          return;
        }

        const seccionObj =
          this.seccionDefensaActualObj ||
          this.seccionesDocente?.[0] ||
          null;

        const idsSecciones = seccionObj
          ? [Number(seccionObj.id)]
          : this.idsSeccionesDocenteDefensa;

        let nombrePeriodo = '';
        const periodoId = seccionObj?.periodo_id || sesionObjetivo?.periodo_id || this.periodoActivoId || null;
        if (periodoId) {
          const { data: perRow } = await window.sbClient
            .from('periodos_academicos')
            .select('*')
            .eq('id', periodoId)
            .maybeSingle();

          if (perRow) {
            nombrePeriodo =
              perRow.codigo ||
              perRow.nombre_periodo ||
              perRow.nombre ||
              perRow.periodo ||
              String(periodoId);
          } else {
            nombrePeriodo = String(periodoId);
          }
        }

        let nombreDocente = '';
        if (this.perfilUsuario?.nombre || this.perfilUsuario?.apellido) {
          nombreDocente = `${this.perfilUsuario.nombre || ''} ${this.perfilUsuario.apellido || ''}`.trim();
        } else if (this.usuarioAuth?.id) {
          const { data: docRow } = await window.sbClient
            .from('docentes')
            .select('nombre, apellido')
            .eq('id', this.usuarioAuth.id)
            .maybeSingle();
          nombreDocente = `${docRow?.nombre || ''} ${docRow?.apellido || ''}`.trim();
        }

        let estudiantesSec = [];
        if (idsSecciones.length > 0) {
          const { data: estRows, error: errEst } = await window.sbClient
            .from('estudiantes')
            .select('id, nombre, apellido, cedula, seccion_id')
            .in('seccion_id', idsSecciones)
            .order('apellido', { ascending: true });

          if (errEst) {
            this.errorDefensa = `No se pudieron cargar los estudiantes para el acta: ${errEst.message}`;
            return;
          }
          estudiantesSec = estRows || [];
        }

        const idsEstudiantes = estudiantesSec.map(e => e.id);
        let propuestasSeccion = [];

        if (idsEstudiantes.length > 0) {
          const { data: propRows, error: errProp } = await window.sbClient
            .from('propuestas')
            .select('id, estudiante_id, titulo, estatus, etapa_actual, fase_votacion, observacion_comision, observacion_docente, creado_en, actualizado_en')
            .in('estudiante_id', idsEstudiantes)
            .order('id', { ascending: true });

          if (errProp) {
            this.errorDefensa = `No se pudieron cargar las propuestas para el acta: ${errProp.message}`;
            return;
          }
          propuestasSeccion = propRows || [];
        }

        const estatusResueltos = new Set(['aprobado', 'aprobado_con_modificacion', 'rechazado']);

        const propuestasEnDefensaPresencial = propuestasSeccion.filter(p => {
          const etapa = String(p.etapa_actual || '').trim().toLowerCase();
          const fase = String(p.fase_votacion || '').trim().toLowerCase();
          return etapa === 'defensa_presencial' && fase === 'defensa_presencial';
        });

        const idsCandidatas = propuestasEnDefensaPresencial.map(p => p.id);
        const votosPorPropuestaSesion = new Map();
        const obsDefensaPorPropuesta = new Map();

        if (idsCandidatas.length > 0) {
          const { data: votosDeSesion, error: errVotosSes } = await window.sbClient
            .from('votos_defensa_presencial')
            .select('propuesta_id, jurado_id, voto, observacion, sesion_id, actualizado_en')
            .eq('sesion_id', sesionObjetivo.id)
            .in('propuesta_id', idsCandidatas)
            .order('id', { ascending: true });

          if (!errVotosSes && Array.isArray(votosDeSesion)) {
            votosDeSesion.forEach(v => {
              const pid = Number(v.propuesta_id);
              const votoLimpio = String(v.voto || '').trim().toLowerCase();

              if (!votosPorPropuestaSesion.has(pid)) {
                votosPorPropuestaSesion.set(pid, []);
              }
              votosPorPropuestaSesion.get(pid).push({
                ...v,
                voto: votoLimpio
              });

              const obsLimpia = String(v.observacion || '').trim();
              if (obsLimpia) {
                if (!obsDefensaPorPropuesta.has(pid)) {
                  obsDefensaPorPropuesta.set(pid, []);
                }
                const listaObs = obsDefensaPorPropuesta.get(pid);
                if (!listaObs.includes(obsLimpia)) {
                  listaObs.push(obsLimpia);
                }
              }
            });
          }
        }

        const propuestasResueltasSesion = propuestasEnDefensaPresencial
          .map(p => {
            const pid = Number(p.id);
            const votosProp = votosPorPropuestaSesion.get(pid) || [];
            const estatusActual = String(p.estatus || '').trim().toLowerCase();
            if (!votosProp.length || !estatusResueltos.has(estatusActual)) {
              return null;
            }
            const estatusDefensa = this.resolverEstatusDesdeVotosDefensa(votosProp, p.estatus);
            if (!estatusResueltos.has(estatusDefensa)) {
              return null;
            }
            return {
              ...p,
              estatusDefensa
            };
          })
          .filter(Boolean);

        const propsPorEst = new Map();
        propuestasResueltasSesion.forEach(p => {
          if (!propsPorEst.has(p.estudiante_id)) {
            propsPorEst.set(p.estudiante_id, []);
          }
          propsPorEst.get(p.estudiante_id).push(p);
        });

        const filasGeneradas = estudiantesSec
          .filter(est => (propsPorEst.get(est.id) || []).length > 0)
          .map(est => {
            const props = propsPorEst.get(est.id) || [];
            const t1 = props[0] ? window.GeneradorActaDefensa.traducirEstatusALetra(props[0].estatusDefensa) : '';
            const t2 = props[1] ? window.GeneradorActaDefensa.traducirEstatusALetra(props[1].estatusDefensa) : '';
            const t3 = props[2] ? window.GeneradorActaDefensa.traducirEstatusALetra(props[2].estatusDefensa) : '';

            const obsLista = props
              .map((p, idx) => {
                const listaObsProp = obsDefensaPorPropuesta.get(Number(p.id)) || [];
                const obs = listaObsProp.join(' / ').trim();
                if (!obs) return '';
                return props.length > 1 ? `T${idx + 1}: ${obs}` : obs;
              })
              .filter(Boolean);

            const apellidoNombre = `${est.apellido || ''} ${est.nombre || ''}`.trim();

            return {
              estudiante_id: est.id,
              cedula: est.cedula || '',
              apellidoNombre,
              t1,
              t2,
              t3,
              observaciones: obsLista.join(' | ')
            };
          });

        await window.GeneradorActaDefensa.descargarPDF({
          subprograma: 'INGENIERÍA EN INFORMÁTICA',
          periodo: nombrePeriodo,
          subproyecto: 'PROYECTO DE GRADO',
          seccion: seccionObj?.codigo_seccion || '',
          profesor: nombreDocente,
          fecha: window.GeneradorActaDefensa.obtenerFechaHoyISO(),
          filas: filasGeneradas
        });

        this.mensajeDefensaOk =
          `Acta de registro de defensa presencial descargada (Sesión #${sesionObjetivo.id} · ${filasGeneradas.length} estudiante(s) resuelto(s) en defensa presencial).`;
      } catch (err) {
        console.error('Error generando PDF de defensa presencial:', err);
        this.errorDefensa = err?.message || 'No se pudo generar el PDF de defensa presencial.';
      } finally {
        this.generandoActaDefensa = false;
      }
    },

    async cargarVotosDefensaParaDocenteSeccion(propuestasIds = []) {
      if (!this.esDocenteDeSeccion || !propuestasIds.length) {
        this.votosDefensaHistorialPorPropuesta = {};
        return;
      }

      const idsLimpios = propuestasIds
        .map(id => Number(id))
        .filter(id => Number.isInteger(id) && id > 0);

      if (!idsLimpios.length) {
        this.votosDefensaHistorialPorPropuesta = {};
        return;
      }

      const { data: votosRows, error: errVotos } = await window.sbClient
        .from('votos_defensa_presencial')
        .select('id, propuesta_id, jurado_id, voto, observacion, le_gusta, actualizado_en')
        .in('propuesta_id', idsLimpios)
        .order('id', { ascending: true });

      if (errVotos) {
        console.warn('No se pudieron cargar votos de defensa presencial para el docente:', errVotos);
        return;
      }

      let mapaJurados = {};
      if ((votosRows || []).length > 0) {
        const { data: juradosRows, error: errJurados } = await window.sbClient.rpc(
          'obtener_nombres_jurados_mis_secciones',
          { p_propuestas_ids: idsLimpios }
        );

        if (errJurados) {
          console.warn('No se pudieron obtener nombres de jurados de defensa:', errJurados);
        } else {
          (juradosRows || []).forEach(d => {
            mapaJurados[d.jurado_id] = `${d.nombre || ''} ${d.apellido || ''}`.trim() || 'Miembro de comisión';
          });
        }
      }

      const agrupados = {};
      (votosRows || []).forEach(v => {
        if (!agrupados[v.propuesta_id]) agrupados[v.propuesta_id] = [];
        agrupados[v.propuesta_id].push({
          ...v,
          voto: String(v.voto || '').trim().toLowerCase(),
          le_gusta: Boolean(v.le_gusta),
          juradoNombre: mapaJurados[v.jurado_id] || 'Miembro de comisión'
        });
      });

      this.votosDefensaHistorialPorPropuesta = agrupados;
    },

    abrirPantallaCompletaDefensa() {
      if (this.propuestaActivaDefensaObj) {
        this.pantallaCompletaDefensa = true;
      }
    },

    cerrarPantallaCompletaDefensa() {
      this.mostrarDetalleVotosProyeccion = false;
      this.pantallaCompletaDefensa = false;
    },

    async abrirPanelDefensaPresencial(seccionId = null) {
      this.errorDefensa = '';
      this.mensajeDefensaOk = '';

      if (seccionId) {
        this.seccionDefensaActivaId = Number(seccionId);
      } else if (this.idsSeccionesDocenteDefensa.length === 1) {
        this.seccionDefensaActivaId = this.idsSeccionesDocenteDefensa[0];
      } else {
        this.seccionDefensaActivaId = null;
      }

      this.panelDefensaAbierto = true;
      this.estudianteDefensaSeleccionadoId = null;
      await this.cargarEstadoDefensaPresencial();
      this.iniciarSincronizacionDefensa();
    },

    cerrarPanelDefensaPresencial() {
      this.panelDefensaAbierto = false;
      this.pantallaCompletaDefensa = false;
      this.mostrarDetalleVotosProyeccion = false;
      this.seccionDefensaActivaId = null;
      this.estudianteDefensaSeleccionadoId = null;
      this.errorDefensa = '';
      this.mensajeDefensaOk = '';
    },

    seleccionarEstudianteDefensa(estudianteId) {
      this.estudianteDefensaSeleccionadoId =
        this.estudianteDefensaSeleccionadoId === estudianteId ? null : estudianteId;
    },

    iniciarSincronizacionDefensa() {
      this.detenerSincronizacionDefensa();

      this.listenerTeclaEscDefensa = (e) => {
        if (e.key === 'Escape') {
          if (this.confirmacionVotoDefensa) {
            this.cancelarConfirmacionVotoDefensa();
            return;
          }
          if (this.pantallaCompletaDefensa) {
            this.cerrarPantallaCompletaDefensa();
          }
        }
      };
      window.addEventListener('keydown', this.listenerTeclaEscDefensa);

      if (window.sbClient && typeof window.sbClient.channel === 'function') {
        this.canalRealtimeDefensa = window.sbClient
          .channel('sala-defensa-presencial')
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'sesiones_defensa' },
            () => {
              this.cargarEstadoDefensaPresencial(true);
            }
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'votos_defensa_presencial' },
            () => {
              this.cargarEstadoDefensaPresencial(true);
            }
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'propuestas' },
            () => {
              this.cargarEstadoDefensaPresencial(true);
            }
          )
          .subscribe();
      }

      this.timerRefrescoDefensa = window.setInterval(() => {
        if (this.usuarioAuth?.id) {
          this.cargarEstadoDefensaPresencial(true);
        }
      }, 4000);
    },

    detenerSincronizacionDefensa() {
      if (this.listenerTeclaEscDefensa) {
        window.removeEventListener('keydown', this.listenerTeclaEscDefensa);
        this.listenerTeclaEscDefensa = null;
      }
      if (this.timerRefrescoDefensa) {
        clearInterval(this.timerRefrescoDefensa);
        this.timerRefrescoDefensa = null;
      }
      if (this.canalRealtimeDefensa && window.sbClient) {
        window.sbClient.removeChannel(this.canalRealtimeDefensa);
        this.canalRealtimeDefensa = null;
      }
    },

    estaJuradoHabilitado(juradoId) {
      return this.juradosHabilitadosIds.includes(juradoId);
    },

    async alternarHabilitacionJurado(juradoId) {
      if (!this.esDocenteDeSeccion) return;
      this.errorDefensa = '';
      this.mensajeDefensaOk = '';

      const idx = this.juradosHabilitadosIds.indexOf(juradoId);
      if (idx >= 0) {
        this.juradosHabilitadosIds.splice(idx, 1);
      } else {
        this.juradosHabilitadosIds.push(juradoId);
      }

      if (this.sesionDefensaActiva?.id) {
        await this.persistirSesionDefensa();
      } else {
        this.mensajeDefensaOk = 'Asistencia de jurados actualizada para la próxima sesión.';
      }
    },

    async seleccionarPropuestaActivaDefensa(propuestaId) {
      if (!this.esDocenteDeSeccion) return;
      this.errorDefensa = '';
      this.mensajeDefensaOk = '';
      this.mostrarDetalleVotosProyeccion = false;

      if (!this.sesionDefensaActiva?.id) {
        this.errorDefensa =
          'Debes pulsar "Iniciar defensa presencial" antes de proyectar propuestas y habilitar votación.';
        return;
      }

      const estabaActiva = Number(this.propuestaActivaDefensaId) === Number(propuestaId);
      this.propuestaActivaDefensaId = estabaActiva ? null : Number(propuestaId);
      this.pantallaCompletaDefensa = !estabaActiva;

      await this.persistirSesionDefensa();
      if (estabaActiva) {
        await this.cargarEstadoDefensaPresencial(true);
      }
    },

    async persistirSesionDefensa() {
      if (!this.usuarioAuth?.id || !window.sbClient) return;
      this.guardandoSesionDefensa = true;
      try {
        const seccionRef = this.seccionDefensaActualObj || this.seccionesDocente?.[0] || null;
        const periodoReferencia =
          seccionRef?.periodo_id ||
          this.sesionDefensaActiva?.periodo_id ||
          null;

        const { data, error } = await window.sbClient.rpc('guardar_sesion_defensa', {
          p_periodo_id: periodoReferencia,
          p_propuesta_activa_id: this.propuestaActivaDefensaId,
          p_jurados_habilitados: this.juradosHabilitadosIds
        });

        if (error) {
          console.error('Error guardando sesión de defensa presencial:', error);
          this.errorDefensa = `No se pudo actualizar la sesión de defensa: ${error.message}`;
          return;
        }

        if (data) {
          this.sesionDefensaActiva = data;
          this.ultimaSesionDefensaId = data.id;
          this.propuestaActivaDefensaId = data.propuesta_activa_id || null;
          if (!this.propuestaActivaDefensaId) {
            this.pantallaCompletaDefensa = false;
            this.mostrarDetalleVotosProyeccion = false;
          }
          this.juradosHabilitadosIds = Array.isArray(data.jurados_habilitados)
            ? data.jurados_habilitados
            : this.juradosHabilitadosIds;
        }
      } finally {
        this.guardandoSesionDefensa = false;
      }
    },

    async cargarEstadoDefensaPresencial(silencioso = false) {
      if (!window.sbClient) return;
      if (this.confirmacionVotoDefensa && silencioso) return;
      if (!silencioso) {
        this.cargandoDefensa = true;
        this.errorDefensa = '';
      }

      try {
        const periodoFiltro =
          this.seccionDefensaActualObj?.periodo_id ||
          this.seccionesDocente?.[0]?.periodo_id ||
          null;

        const { data: juradosRows, error: errJurados } = await window.sbClient.rpc(
          'listar_jurados_defensa',
          { p_periodo_id: periodoFiltro }
        );

        if (!errJurados && Array.isArray(juradosRows)) {
          this.juradosDisponiblesDefensa = juradosRows.map(j => ({
            ...j,
            nombreCompleto: `${j.nombre || ''} ${j.apellido || ''}`.trim() || j.correo || 'Jurado'
          }));
        }

        let sesion = null;

        if (this.esDocenteDeSeccion && this.usuarioAuth?.id) {
          const { data: sesionesDocente } = await window.sbClient
            .from('sesiones_defensa')
            .select('*')
            .eq('docente_id', this.usuarioAuth.id)
            .eq('activa', true)
            .order('actualizado_en', { ascending: false })
            .limit(1);

          sesion = sesionesDocente && sesionesDocente.length > 0 ? sesionesDocente[0] : null;
        } else {
          const { data: sesionesRows } = await window.sbClient
            .from('sesiones_defensa')
            .select('*')
            .eq('activa', true)
            .order('actualizado_en', { ascending: false })
            .limit(1);

          sesion = sesionesRows && sesionesRows.length > 0 ? sesionesRows[0] : null;
        }

        this.sesionDefensaActiva = sesion;
        if (sesion?.id) {
          this.ultimaSesionDefensaId = sesion.id;
        }

        const idsJuradosPeriodo = new Set(
          this.juradosDisponiblesDefensa.map(j => j.docente_id)
        );

        if (sesion && Array.isArray(sesion.jurados_habilitados) && sesion.jurados_habilitados.length > 0) {
          const filtradosPeriodo = sesion.jurados_habilitados.filter(id => idsJuradosPeriodo.has(id));
          this.juradosHabilitadosIds = filtradosPeriodo.length > 0
            ? filtradosPeriodo
            : [...idsJuradosPeriodo];
        } else if (!this.juradosHabilitadosIds.length) {
          this.juradosHabilitadosIds = [...idsJuradosPeriodo];
        }

        const { data: propuestasRows, error: errProp } = await window.sbClient
          .from('propuestas')
          .select('*')
          .eq('etapa_actual', 'defensa_presencial')
          .eq('estatus', 'pendiente')
          .order('id', { ascending: true });

        if (errProp) {
          if (!silencioso) {
            this.errorDefensa = `No se pudieron cargar las propuestas para defensa presencial: ${errProp.message}`;
          }
          return;
        }

        const listaDefensa = [...(propuestasRows || [])];

        if (
          sesion &&
          sesion.propuesta_activa_id &&
          !listaDefensa.some(p => Number(p.id) === Number(sesion.propuesta_activa_id))
        ) {
          const { data: propProyectadaRow } = await window.sbClient
            .from('propuestas')
            .select('*')
            .eq('id', Number(sesion.propuesta_activa_id))
            .maybeSingle();

          if (propProyectadaRow) {
            listaDefensa.push(propProyectadaRow);
          }
        }

        if (!listaDefensa.length) {
          this.propuestasDefensaPendientes = [];
          this.propuestaActivaDefensaId = null;
          this.pantallaCompletaDefensa = false;
          this.mostrarDetalleVotosProyeccion = false;
          this.estudianteDefensaSeleccionadoId = null;
          this.votosDefensaPorPropuesta = {};
          this.leGustaDefensaPorPropuesta = {};
          return;
        }

        const idsEstudiantes = [...new Set(listaDefensa.map(p => p.estudiante_id).filter(Boolean))];
        const mapaNumero = new Map();

        if (idsEstudiantes.length > 0) {
          const { data: todasEst } = await window.sbClient
            .from('propuestas')
            .select('*')
            .in('estudiante_id', idsEstudiantes)
            .order('id', { ascending: true });

          if (
            todasEst &&
            window.AppUtils &&
            typeof window.AppUtils.construirMapaNumeracionPorEstudiante === 'function'
          ) {
            const resNum = window.AppUtils.construirMapaNumeracionPorEstudiante(todasEst);
            for (const [k, v] of resNum.mapaNumero.entries()) {
              mapaNumero.set(k, v);
            }
          }
        }

        let estudiantesData = [];
        if (idsEstudiantes.length > 0) {
          const { data: estRows } = await window.sbClient
            .from('estudiantes')
            .select('id, nombre, apellido, cedula, seccion_id')
            .in('id', idsEstudiantes);
          estudiantesData = estRows || [];
        }

        const idsSecciones = [...new Set(estudiantesData.map(e => e.seccion_id).filter(Boolean))];
        const mapaSecciones = {};
        if (idsSecciones.length > 0) {
          const { data: secRows } = await window.sbClient
            .from('secciones')
            .select('id, codigo_seccion, periodo_id')
            .in('id', idsSecciones);
          (secRows || []).forEach(s => {
            mapaSecciones[s.id] = s;
          });
        }

        const mapaEstudiantes = {};
        estudiantesData.forEach(est => {
          const sec = mapaSecciones[est.seccion_id];
          mapaEstudiantes[est.id] = {
            nombreCompleto: `${est.nombre || ''} ${est.apellido || ''}`.trim() || 'Estudiante',
            cedula: est.cedula || '',
            seccionId: est.seccion_id ? Number(est.seccion_id) : null,
            codigoSeccion: sec?.codigo_seccion || ''
          };
        });

        const idsPropuestas = listaDefensa.map(p => p.id);
        let queryVotos = window.sbClient
          .from('votos_defensa_presencial')
          .select('id, propuesta_id, jurado_id, voto, observacion, le_gusta, sesion_id')
          .in('propuesta_id', idsPropuestas);

        if (sesion?.id) {
          queryVotos = queryVotos.eq('sesion_id', sesion.id);
        }

        const { data: votosRows } = await queryVotos;

        const votosAgrupados = {};
        const nuevoMapaLikes = {};
        const uidActual = this.usuarioAuth?.id || null;

        (votosRows || []).forEach(v => {
          if (!votosAgrupados[v.propuesta_id]) votosAgrupados[v.propuesta_id] = [];
          const votoLimpio = String(v.voto || '').trim().toLowerCase();
          const likeBool = Boolean(v.le_gusta);
          votosAgrupados[v.propuesta_id].push({
            ...v,
            voto: votoLimpio,
            le_gusta: likeBool
          });
          if (uidActual && v.jurado_id === uidActual) {
            nuevoMapaLikes[v.propuesta_id] = likeBool;
          }
        });

        this.votosDefensaPorPropuesta = votosAgrupados;
        this.leGustaDefensaPorPropuesta = nuevoMapaLikes;

        this.propuestasDefensaPendientes = listaDefensa.map(p => {
          const est = mapaEstudiantes[p.estudiante_id] || {};
          return {
            ...p,
            numero_propuesta: mapaNumero.get(p.id) || '1',
            estudianteNombre: est.nombreCompleto || 'Estudiante',
            estudianteCedula: est.cedula || '',
            seccion_id: est.seccionId || null,
            codigoSeccion: est.codigoSeccion || ''
          };
        });

        if (
          this.estudianteDefensaSeleccionadoId &&
          !this.estudiantesDefensaAgrupados.some(e => e.estudiante_id === this.estudianteDefensaSeleccionadoId)
        ) {
          this.estudianteDefensaSeleccionadoId = null;
        }

        if (sesion && sesion.propuesta_activa_id) {
          const existeActiva = this.propuestasDefensaPendientes.some(
            p => Number(p.id) === Number(sesion.propuesta_activa_id)
          );
          this.propuestaActivaDefensaId = existeActiva ? Number(sesion.propuesta_activa_id) : null;
          if (!this.propuestaActivaDefensaId) {
            this.pantallaCompletaDefensa = false;
            this.mostrarDetalleVotosProyeccion = false;
            this.confirmacionVotoDefensa = null;
          }
        } else {
          this.propuestaActivaDefensaId = null;
          this.pantallaCompletaDefensa = false;
          this.mostrarDetalleVotosProyeccion = false;
          this.confirmacionVotoDefensa = null;
        }
      } finally {
        if (!silencioso) {
          this.cargandoDefensa = false;
        }
      }
    },

    solicitarConfirmacionVotoDefensa(propuesta, votoDeseado) {
      this.errorDefensa = '';
      this.mensajeDefensaOk = '';

      const propId = propuesta?.id;
      if (propId !== undefined && propId !== null) {
        this.erroresDefensaJurado[propId] = '';
      }

      if (!this.usuarioAuth?.id) {
        this.errorDefensa = 'No se pudo identificar al miembro de la comisión.';
        return;
      }

      if (!this.sesionDefensaActiva?.id) {
        this.errorDefensa = 'No hay una sesión de defensa presencial activa en este momento.';
        return;
      }

      const listaVotosProp = this.votosDefensaPorPropuesta[propuesta.id] || [];
      if (listaVotosProp.some(v => v.jurado_id === this.usuarioAuth.id)) {
        this.errorDefensa = 'Ya confirmaste tu voto en esta propuesta para la defensa presencial y no es posible realizar otro voto.';
        return;
      }

      if (!this.propuestaActivaDefensaId || Number(this.propuestaActivaDefensaId) !== Number(propuesta.id)) {
        this.errorDefensa = 'Esta propuesta no está actualmente habilitada en proyección por el docente de proyecto de grado.';
        return;
      }

      if (!this.estoyHabilitadoEnDefensa) {
        this.errorDefensa = 'No estás habilitado para votar en esta sesión de defensa presencial.';
        return;
      }

      const obs = (this.observacionesDefensaJurado[propuesta.id] || '').trim();
      const requiereObs =
        votoDeseado === 'rechazar' ||
        votoDeseado === 'rechazado' ||
        votoDeseado === 'aprobar_con_modificacion';

      if (requiereObs && !obs) {
        const msg =
          votoDeseado === 'aprobar_con_modificacion'
            ? 'Debes indicar las modificaciones solicitadas en la defensa presencial.'
            : 'Debes indicar el motivo del rechazo en la defensa presencial.';

        if (propId !== undefined && propId !== null) {
          this.erroresDefensaJurado[propId] = msg;
        } else {
          this.errorDefensa = msg;
        }

        this.$nextTick(() => {
          const el = document.getElementById(`obsDefensa_${propId}`);
          if (el) {
            el.focus({ preventScroll: true });
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        });
        return;
      }

      const etiquetas = {
        aprobar: 'Aprobar',
        aprobar_con_modificacion: 'Aprobar con modificación',
        rechazar: 'Rechazar'
      };

      this.confirmacionVotoDefensa = {
        propuesta,
        votoDeseado,
        decision: votoDeseado,
        etiquetaVoto: etiquetas[votoDeseado] || votoDeseado,
        observacion: obs
      };
    },

    cancelarConfirmacionVotoDefensa() {
      this.confirmacionVotoDefensa = null;
    },

    async confirmarYRegistrarVotoDefensa() {
      if (!this.confirmacionVotoDefensa) return;
      const { propuesta, votoDeseado } = this.confirmacionVotoDefensa;
      this.confirmacionVotoDefensa = null;
      await this.emitirVotoDefensaPresencial(propuesta, votoDeseado);
    },

    async emitirVotoDefensaPresencial(propuesta, votoDeseado) {
      this.errorDefensa = '';
      this.mensajeDefensaOk = '';

      const propId = propuesta?.id;
      if (propId !== undefined && propId !== null) {
        this.erroresDefensaJurado[propId] = '';
      }

      if (!this.usuarioAuth?.id) {
        this.errorDefensa = 'No se pudo identificar al miembro de la comisión.';
        return;
      }

      if (!this.sesionDefensaActiva?.id) {
        this.errorDefensa = 'No hay una sesión de defensa presencial activa en este momento.';
        return;
      }

      const listaVotosProp = this.votosDefensaPorPropuesta[propuesta.id] || [];
      if (listaVotosProp.some(v => v.jurado_id === this.usuarioAuth.id)) {
        this.errorDefensa = 'Ya confirmaste tu voto en esta propuesta para la defensa presencial y no es posible realizar otro voto.';
        return;
      }

      if (!this.propuestaActivaDefensaId || Number(this.propuestaActivaDefensaId) !== Number(propuesta.id)) {
        this.errorDefensa = 'Esta propuesta no está actualmente habilitada en proyección por el docente de proyecto de grado.';
        return;
      }

      if (!this.estoyHabilitadoEnDefensa) {
        this.errorDefensa = 'No estás habilitado para votar en esta sesión de defensa presencial.';
        return;
      }

      const obs = (this.observacionesDefensaJurado[propuesta.id] || '').trim();
      const requiereObs =
        votoDeseado === 'rechazar' ||
        votoDeseado === 'rechazado' ||
        votoDeseado === 'aprobar_con_modificacion';

      if (requiereObs && !obs) {
        const msg =
          votoDeseado === 'aprobar_con_modificacion'
            ? 'Debes indicar las modificaciones solicitadas en la defensa presencial.'
            : 'Debes indicar el motivo del rechazo en la defensa presencial.';

        if (propId !== undefined && propId !== null) {
          this.erroresDefensaJurado[propId] = msg;
        } else {
          this.errorDefensa = msg;
        }
        return;
      }

      this.votandoDefensaId = propuesta.id;
      try {
        const { data: resultado, error } = await window.sbClient.rpc(
          'votar_y_resolver_defensa_presencial',
          {
            p_propuesta_id: propuesta.id,
            p_voto: votoDeseado,
            p_observacion: obs || null,
            p_sesion_id: this.sesionDefensaActiva?.id || null,
            p_jurados_habilitados: this.juradosHabilitadosIds.length ? this.juradosHabilitadosIds : null
          }
        );

        if (error) {
          console.error('Error registrando voto de defensa presencial:', error);
          this.errorDefensa = `No se pudo registrar tu voto: ${error.message}`;
          return;
        }

        const estatusResuelto = resultado?.estatus_resuelto || null;
        const totalVotos = resultado?.total_votos || 0;
        const totalJurados = resultado?.total_jurados || 1;
        const mayoria = resultado?.mayoria_necesaria || 1;

        if (estatusResuelto) {
          const etiquetaDictamen =
            estatusResuelto === 'aprobado'
              ? 'APROBADA'
              : estatusResuelto === 'aprobado_con_modificacion'
                ? 'APROBADA CON MODIFICACIÓN'
                : 'RECHAZADA';

          this.mensajeDefensaOk =
            `Votación completada (${totalVotos}/${totalJurados}, mayoría ${mayoria}). La propuesta "${propuesta.titulo}" quedó ${etiquetaDictamen} en defensa presencial.`;
        } else {
          this.mensajeDefensaOk =
            `Tu voto fue registrado en tiempo real (${totalVotos} de ${totalJurados} jurados habilitados han votado).`;
        }

        this.observacionesDefensaJurado[propuesta.id] = '';
        if (propId !== undefined && propId !== null) {
          this.erroresDefensaJurado[propId] = '';
        }

        await this.cargarEstadoDefensaPresencial(true);
        if (this.mostrarHistorialDocente && typeof this.cargarHistorialTodosEstudiantesDocente === 'function') {
          await this.cargarHistorialTodosEstudiantesDocente();
        }
      } finally {
        this.votandoDefensaId = null;
      }
    },

    async alternarLikeDefensa(propuestaId, votoActual) {
      this.errorDefensa = '';
      this.mensajeDefensaOk = '';

      if (!propuestaId || votoActual !== 'aprobar') {
        this.errorDefensa = 'Solo puedes dar "Me gusta" después de emitir un voto de Aprobar en defensa presencial.';
        return;
      }

      this.alternandoLikeDefensaId = propuestaId;
      try {
        const { data, error } = await window.sbClient.rpc('alternar_like_propuesta', {
          p_propuesta_id: Number(propuestaId),
          p_etapa: 'defensa_presencial'
        });

        if (error) {
          console.error('Error alternando Me gusta en defensa presencial:', error);
          this.errorDefensa = `No se pudo actualizar el "Me gusta": ${error.message}`;
          return;
        }

        const nuevoEstado = Boolean(data?.le_gusta);
        this.leGustaDefensaPorPropuesta[propuestaId] = nuevoEstado;

        await this.cargarEstadoDefensaPresencial(true);
        if (this.mostrarHistorialDocente && typeof this.cargarVotosDefensaParaDocenteSeccion === 'function') {
          const idsHist = this.estudiantesHistorialDocente.flatMap(e => (e.propuestas || []).map(p => p.id));
          await this.cargarVotosDefensaParaDocenteSeccion(idsHist);
        }
      } finally {
        this.alternandoLikeDefensaId = null;
      }
    }
  }
};