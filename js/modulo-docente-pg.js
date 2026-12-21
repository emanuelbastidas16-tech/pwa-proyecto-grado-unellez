window.ModuloDocentePG = {
  data() {
    return {
      seccionesDocente: [],
      fechasLimiteEdicion: {},
      editandoFechaSeccionId: null,
      guardandoFechaSeccionId: null,
      seccionCopiadaId: null,
      propuestasPrimerFiltro: [],
      seccionSeleccionadaId: null,
      estudianteSeleccionadoId: null,
      cargandoPropuestasDocente: false,
      evaluandoPropuestaId: null,
      observacionesDocente: {},
      votosPorPropuestaDocente: {},
      votacionesAbiertasPropuesta: {},
      mostrarHistorialDocente: false,
      seccionHistorialId: null,
      cargandoHistorialDocente: false,
      estudiantesHistorialDocente: [],
      estudianteHistorialSeleccionadoId: null
    };
  },

  computed: {
    seccionSeleccionadaObj() {
      if (!this.seccionSeleccionadaId) return null;
      return this.seccionesDocente.find(s => Number(s.id) === Number(this.seccionSeleccionadaId)) || null;
    },

    seccionHistorialObj() {
      if (!this.seccionHistorialId) return null;
      return this.seccionesDocente.find(s => Number(s.id) === Number(this.seccionHistorialId)) || null;
    },

    estudiantesHistorialFiltrados() {
      if (!this.seccionHistorialId) return this.estudiantesHistorialDocente;
      return this.estudiantesHistorialDocente.filter(
        est => Number(est.seccion_id) === Number(this.seccionHistorialId)
      );
    },

    estudiantesConPropuestasPrimerFiltro() {
      const gruposMap = new Map();

      for (const prop of this.propuestasPrimerFiltro) {
        const key = prop.estudiante_id;
        if (!gruposMap.has(key)) {
          gruposMap.set(key, {
            estudiante_id: key,
            seccion_id: prop.seccion_id,
            nombreCompleto: prop.estudianteNombre || 'Estudiante',
            cedula: prop.estudianteCedula || '',
            codigoSeccion: prop.codigoSeccion || '',
            propuestas: []
          });
        }
        gruposMap.get(key).propuestas.push(prop);
      }

      return Array.from(gruposMap.values());
    },

    estudiantesDeSeccionSeleccionada() {
      if (!this.seccionSeleccionadaId) return [];
      return this.estudiantesConPropuestasPrimerFiltro.filter(
        est => Number(est.seccion_id) === Number(this.seccionSeleccionadaId)
      );
    }
  },

  methods: {
    obtenerVotosComisionParaDocente(propuestaId) {
      if (!this.esDocenteDeSeccion) return [];
      return this.votosPorPropuestaDocente[propuestaId] || [];
    },

    alternarVotacionesPropuesta(propuestaId) {
      this.votacionesAbiertasPropuesta[propuestaId] =
        !this.votacionesAbiertasPropuesta[propuestaId];
    },

    async copiarEnlaceSeccion(seccion) {
      const enlace = this.construirEnlaceSeccion(seccion?.token_acceso);
      if (!enlace) return;

      let copiado = false;

      if (navigator.clipboard && window.isSecureContext) {
        try {
          await navigator.clipboard.writeText(enlace);
          copiado = true;
        } catch (err) {
          copiado = false;
        }
      }

      if (!copiado) {
        try {
          const inputTemp = document.createElement('input');
          inputTemp.value = enlace;
          inputTemp.setAttribute('readonly', '');
          inputTemp.style.position = 'fixed';
          inputTemp.style.opacity = '0';
          document.body.appendChild(inputTemp);
          inputTemp.select();
          inputTemp.setSelectionRange(0, enlace.length);
          copiado = document.execCommand('copy');
          document.body.removeChild(inputTemp);
        } catch (err) {
          copiado = false;
        }
      }

      if (copiado) {
        this.seccionCopiadaId = seccion.id;
        this.mensajeDocenteOk = `Enlace de la sección ${seccion.codigo_seccion} copiado al portapapeles.`;
        setTimeout(() => {
          if (this.seccionCopiadaId === seccion.id) {
            this.seccionCopiadaId = null;
          }
        }, 2000);
      } else {
        this.errorDocente = 'No se pudo copiar automáticamente. Selecciona el enlace y cópialo manualmente.';
      }
    },

    enviarEnlacePorWhatsapp(seccion) {
      if (!seccion?.token_acceso) return;
      if (window.AppUtils && typeof window.AppUtils.construirUrlApiWhatsapp === 'function') {
        const urlWhatsapp = window.AppUtils.construirUrlApiWhatsapp(seccion);
        window.open(urlWhatsapp, '_blank', 'noopener,noreferrer');
        return;
      }
      const urlBase = `${window.location.origin}${window.location.pathname}`;
      const enlace = `${urlBase}?token=${encodeURIComponent(seccion.token_acceso)}`;
      const mensaje =
        `Hola, este es el enlace oficial de inscripción para la sección ${seccion.codigo_seccion} ` +
        `en el Sistema de Propuestas de Grado - UNELLEZ:\n${enlace}`;
      window.open(
        `https://api.whatsapp.com/send?text=${encodeURIComponent(mensaje)}`,
        '_blank',
        'noopener,noreferrer'
      );
    },

    alternarEdicionFechaSeccion(seccion) {
      if (this.editandoFechaSeccionId === seccion.id) {
        this.editandoFechaSeccionId = null;
      } else {
        if (window.AppUtils && typeof window.AppUtils.isoToDatetimeLocal === 'function') {
          this.fechasLimiteEdicion[seccion.id] = window.AppUtils.isoToDatetimeLocal(seccion.fecha_limite);
        } else {
          this.fechasLimiteEdicion[seccion.id] = '';
        }
        this.editandoFechaSeccionId = seccion.id;
      }
    },

    async guardarFechaLimiteSeccion(seccion) {
      this.errorDocente = '';
      this.mensajeDocenteOk = '';

      const valorLocal = this.fechasLimiteEdicion[seccion.id];
      if (!valorLocal) {
        this.errorDocente = `Debes seleccionar una fecha límite para la sección ${seccion.codigo_seccion}.`;
        return;
      }

      const fechaObj = new Date(valorLocal);
      if (Number.isNaN(fechaObj.getTime())) {
        this.errorDocente = 'La fecha límite ingresada no es válida.';
        return;
      }

      this.guardandoFechaSeccionId = seccion.id;
      try {
        const fechaIso = fechaObj.toISOString();
        const { error } = await window.sbClient
          .from('secciones')
          .update({ fecha_limite: fechaIso })
          .eq('id', seccion.id);

        if (error) {
          console.error('Error actualizando fecha_limite de sección:', error);
          this.errorDocente = `No se pudo guardar la fecha límite: ${error.message}`;
          return;
        }

        seccion.fecha_limite = fechaIso;
        this.editandoFechaSeccionId = null;
        this.mensajeDocenteOk = `Fecha límite actualizada para la sección ${seccion.codigo_seccion}.`;
      } finally {
        this.guardandoFechaSeccionId = null;
      }
    },

    contarEstudiantesSeccion(seccionId) {
      return this.estudiantesConPropuestasPrimerFiltro.filter(
        est => Number(est.seccion_id) === Number(seccionId)
      ).length;
    },

    seleccionarSeccionDocente(seccionId) {
      if (Number(this.seccionSeleccionadaId) === Number(seccionId)) {
        this.seccionSeleccionadaId = null;
        this.estudianteSeleccionadoId = null;
        this.editandoFechaSeccionId = null;
      } else {
        this.seccionSeleccionadaId = seccionId;
        this.estudianteSeleccionadoId = null;
        this.editandoFechaSeccionId = null;
        if (typeof this.desplazarHaciaSeccion === 'function') {
          this.desplazarHaciaSeccion('panelPropuestasPendientes');
        }
      }
    },

    seleccionarEstudiantePrimerFiltro(estudianteId) {
      this.estudianteSeleccionadoId =
        this.estudianteSeleccionadoId === estudianteId ? null : estudianteId;
    },

    async alternarHistorialDocente(seccionId = null) {
      this.errorDocente = '';
      const seccionNum = seccionId !== null && seccionId !== undefined ? Number(seccionId) : null;

      if (this.mostrarHistorialDocente && Number(this.seccionHistorialId) === Number(seccionNum)) {
        this.mostrarHistorialDocente = false;
        this.seccionHistorialId = null;
        this.estudianteHistorialSeleccionadoId = null;
        return;
      }

      this.mostrarHistorialDocente = true;
      this.seccionHistorialId = seccionNum;
      this.estudianteHistorialSeleccionadoId = null;
      this.votacionesAbiertasPropuesta = {};
      if (typeof this.votosDefensaAbiertosPropuesta === 'object' && this.votosDefensaAbiertosPropuesta !== null) {
        this.votosDefensaAbiertosPropuesta = {};
      }
      await this.cargarHistorialTodosEstudiantesDocente();
      if (typeof this.desplazarHaciaSeccion === 'function') {
        this.desplazarHaciaSeccion('panelHistorialAlumno');
      }
    },

    seleccionarEstudianteHistorial(estudianteId) {
      this.estudianteHistorialSeleccionadoId =
        this.estudianteHistorialSeleccionadoId === estudianteId ? null : estudianteId;
    },

    async cargarVotosParaDocenteSeccion(propuestasIds = []) {
      if (!this.esDocenteDeSeccion || !propuestasIds.length) {
        this.votosPorPropuestaDocente = {};
        return;
      }

      const idsLimpios = propuestasIds
        .map(id => Number(id))
        .filter(id => Number.isInteger(id) && id > 0);

      if (!idsLimpios.length) {
        this.votosPorPropuestaDocente = {};
        return;
      }

      const { data: votosRows, error: errVotos } = await window.sbClient
        .from('votos_comision')
        .select('id, propuesta_id, jurado_id, voto, observacion, le_gusta, actualizado_en')
        .in('propuesta_id', idsLimpios)
        .order('id', { ascending: true });

      if (errVotos) {
        console.warn('No se pudieron cargar votos de comisión para el docente:', errVotos);
        return;
      }

      let mapaJurados = {};
      if ((votosRows || []).length > 0) {
        const { data: juradosRows, error: errJurados } = await window.sbClient.rpc(
          'obtener_nombres_jurados_mis_secciones',
          { p_propuestas_ids: idsLimpios }
        );

        if (errJurados) {
          console.warn('No se pudieron obtener nombres de jurados:', errJurados);
        } else {
          (juradosRows || []).forEach(d => {
            mapaJurados[d.jurado_id] = `${d.nombre || ''} ${d.apellido || ''}`.trim() || 'Miembro de comisión';
          });
        }
      }

      const agrupados = {};
      (votosRows || []).forEach(v => {
        if (!agrupados[v.propuesta_id]) agrupados[v.propuesta_id] = [];
        const votoLimpio = String(v.voto || '').trim().toLowerCase();
        agrupados[v.propuesta_id].push({
          ...v,
          voto: votoLimpio,
          le_gusta: Boolean(v.le_gusta),
          juradoNombre: mapaJurados[v.jurado_id] || 'Miembro de comisión'
        });
      });

      this.votosPorPropuestaDocente = agrupados;
    },

    async cargarHistorialTodosEstudiantesDocente(opciones = {}) {
      const silencioso = Boolean(opciones?.silencioso);

      if (!this.seccionesDocente.length) {
        this.estudiantesHistorialDocente = [];
        return;
      }

      if (!silencioso) {
        this.cargandoHistorialDocente = true;
        this.errorDocente = '';
      }

      try {
        const mapaSecciones = {};
        this.seccionesDocente.forEach(s => {
          mapaSecciones[s.id] = s.codigo_seccion;
        });

        const idsSecciones = this.seccionesDocente.map(s => s.id);

        const { data: estudiantesSec, error: errEst } = await window.sbClient
          .from('estudiantes')
          .select('id, nombre, apellido, cedula, seccion_id')
          .in('seccion_id', idsSecciones)
          .order('apellido', { ascending: true });

        if (errEst) {
          console.error('Error consultando estudiantes para historial:', errEst);
          if (!silencioso) {
            this.errorDocente = 'No se pudo cargar la lista de estudiantes para el historial.';
          }
          return;
        }

        if (!estudiantesSec || estudiantesSec.length === 0) {
          this.estudiantesHistorialDocente = [];
          return;
        }

        const idsEstudiantes = estudiantesSec.map(e => e.id);

        const { data: todasPropuestas, error: errProp } = await window.sbClient
          .from('propuestas')
          .select('*')
          .in('estudiante_id', idsEstudiantes)
          .order('id', { ascending: true });

        if (errProp) {
          console.error('Error consultando propuestas para historial:', errProp);
          if (!silencioso) {
            this.errorDocente = 'No se pudo cargar el historial de propuestas.';
          }
          return;
        }

        const idsPropuestas = (todasPropuestas || []).map(p => p.id);
        await this.cargarVotosParaDocenteSeccion(idsPropuestas);
        if (typeof this.cargarVotosDefensaParaDocenteSeccion === 'function') {
          await this.cargarVotosDefensaParaDocenteSeccion(idsPropuestas);
        }

        const { agrupadas: propuestasPorEstudiante } =
          this.construirNumeracionSegura(todasPropuestas || []);

        this.estudiantesHistorialDocente = estudiantesSec.map(est => ({
          id: est.id,
          seccion_id: est.seccion_id,
          nombreCompleto: `${est.nombre || ''} ${est.apellido || ''}`.trim() || 'Estudiante',
          cedula: est.cedula || '',
          codigoSeccion: mapaSecciones[est.seccion_id] || ('ID ' + est.seccion_id),
          propuestas: (propuestasPorEstudiante.get(est.id) || []).map(p => ({
            ...p,
            votosComision: this.obtenerVotosComisionParaDocente(p.id)
          }))
        }));
      } finally {
        if (!silencioso) {
          this.cargandoHistorialDocente = false;
        }
      }
    },

    async cargarPropuestasPrimerFiltroDocente(opciones = {}) {
      const silencioso = Boolean(opciones?.silencioso);

      if (!this.seccionesDocente.length) {
        this.propuestasPrimerFiltro = [];
        this.estudianteSeleccionadoId = null;
        return;
      }

      if (!silencioso || this.propuestasPrimerFiltro.length === 0) {
        this.cargandoPropuestasDocente = true;
      }
      if (!silencioso) {
        this.errorDocente = '';
      }

      try {
        const mapaSecciones = {};
        this.seccionesDocente.forEach(s => {
          mapaSecciones[s.id] = s.codigo_seccion;
        });

        const idsSecciones = this.seccionesDocente.map(s => s.id);

        const { data: estudiantesSec, error: errEst } = await window.sbClient
          .from('estudiantes')
          .select('id, nombre, apellido, cedula, seccion_id')
          .in('seccion_id', idsSecciones);

        if (errEst) {
          console.error('Error consultando estudiantes de secciones:', errEst);
          if (!silencioso) {
            this.errorDocente = 'No se pudieron cargar los estudiantes de tus secciones.';
          }
          return;
        }

        if (!estudiantesSec || estudiantesSec.length === 0) {
          this.propuestasPrimerFiltro = [];
          this.estudianteSeleccionadoId = null;
          return;
        }

        const mapaEstudiantes = {};
        estudiantesSec.forEach(est => {
          mapaEstudiantes[est.id] = {
            seccion_id: est.seccion_id,
            nombreCompleto: `${est.nombre || ''} ${est.apellido || ''}`.trim(),
            cedula: est.cedula,
            codigoSeccion: mapaSecciones[est.seccion_id] || ('ID ' + est.seccion_id)
          };
        });

        const idsEstudiantes = estudiantesSec.map(e => e.id);

        const { data: todasPropuestasEst, error: errProp } = await window.sbClient
          .from('propuestas')
          .select('*')
          .in('estudiante_id', idsEstudiantes)
          .order('id', { ascending: true });

        if (errProp) {
          console.error('Error consultando propuestas en propuestas pendientes:', errProp);
          if (!silencioso) {
            this.errorDocente = 'No se pudieron cargar las propuestas pendientes.';
          }
          return;
        }

        await this.cargarVotosParaDocenteSeccion((todasPropuestasEst || []).map(p => p.id));

        const { mapaNumero } = this.construirNumeracionSegura(todasPropuestasEst || []);

        const pendientesPrimerFiltro = (todasPropuestasEst || []).filter(
          p => p.etapa_actual === 'primer_filtro' && p.estatus === 'pendiente'
        );

        this.propuestasPrimerFiltro = pendientesPrimerFiltro.map(p => {
          const estInfo = mapaEstudiantes[p.estudiante_id] || {};
          if (this.observacionesDocente[p.id] === undefined) {
            this.observacionesDocente[p.id] = p.observacion_docente || '';
          }
          return {
            ...p,
            numero_propuesta: mapaNumero.get(p.id) || 1,
            seccion_id: estInfo.seccion_id || null,
            estudianteNombre: estInfo.nombreCompleto || 'Estudiante',
            estudianteCedula: estInfo.cedula || '',
            codigoSeccion: estInfo.codigoSeccion || '',
            votosComision: this.obtenerVotosComisionParaDocente(p.id)
          };
        });

        const idsEstudiantesEnSeccion = new Set(
          this.estudiantesDeSeccionSeleccionada.map(e => e.estudiante_id)
        );
        if (this.estudianteSeleccionadoId && !idsEstudiantesEnSeccion.has(this.estudianteSeleccionadoId)) {
          this.estudianteSeleccionadoId = null;
        }
      } finally {
        this.cargandoPropuestasDocente = false;
      }
    },

    async evaluarPropuestaDocente(propuesta, decision) {
      this.errorDocente = '';
      this.mensajeDocenteOk = '';

      const obs = (this.observacionesDocente[propuesta.id] || '').trim();
      if (decision === 'rechazar' && !obs) {
        this.errorDocente = 'Debes escribir el motivo del rechazo para indicarle al alumno por qué fue rechazada la propuesta.';
        return;
      }

      this.evaluandoPropuestaId = propuesta.id;
      try {
        const payload = decision === 'comision'
          ? {
              etapa_actual: 'segundo_filtro',
              fase_votacion: 'segundo_filtro',
              estatus: 'pendiente',
              observacion_docente: null,
              actualizado_en: new Date().toISOString()
            }
          : {
              estatus: 'rechazado',
              observacion_docente: obs,
              actualizado_en: new Date().toISOString()
            };

        const { error } = await window.sbClient
          .from('propuestas')
          .update(payload)
          .eq('id', propuesta.id);

        if (error) {
          console.error('Error evaluando propuesta en propuestas pendientes:', error);
          this.errorDocente = `No se pudo actualizar la propuesta: ${error.message}`;
          return;
        }

        this.propuestasPrimerFiltro = this.propuestasPrimerFiltro.filter(
          p => Number(p.id) !== Number(propuesta.id)
        );
        this.observacionesDocente[propuesta.id] = '';

        const aunTienePendientes = this.estudiantesDeSeccionSeleccionada.some(
          est => est.estudiante_id === propuesta.estudiante_id
        );
        if (!aunTienePendientes && this.estudianteSeleccionadoId === propuesta.estudiante_id) {
          this.estudianteSeleccionadoId = null;
        }

        this.mensajeDocenteOk =
          decision === 'comision'
            ? `La propuesta "${propuesta.titulo}" fue enviada a Comisión (Segundo Filtro).`
            : `La propuesta "${propuesta.titulo}" fue rechazada con su motivo para el alumno.`;

        await this.cargarPropuestasPrimerFiltroDocente({ silencioso: true });
        if (this.esDocenteComision && typeof this.cargarPropuestasComision === 'function') {
          await this.cargarPropuestasComision();
        }
        await this.cargarHistorialTodosEstudiantesDocente({ silencioso: !this.mostrarHistorialDocente });
      } finally {
        this.evaluandoPropuestaId = null;
      }
    }
  }
};