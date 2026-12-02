window.ModuloDocente = {
  data() {
    return {
      seccionesDocente: [],
      fechasLimiteEdicion: {},
      editandoFechaSeccionId: null,
      guardandoFechaSeccionId: null,
      propuestasPrimerFiltro: [],
      seccionSeleccionadaId: null,
      estudianteSeleccionadoId: null,
      cargandoPropuestasDocente: false,
      evaluandoPropuestaId: null,
      observacionesDocente: {},
      propuestasComision: [],
      estudianteComisionSeleccionadoId: null,
      cargandoPropuestasComision: false,
      evaluandoComisionId: null,
      observacionesComision: {},
      mostrarHistorialDocente: false,
      cargandoHistorialDocente: false,
      estudiantesHistorialDocente: [],
      estudianteHistorialSeleccionadoId: null
    };
  },

  computed: {
    esDocenteDeSeccion() {
      if (this.tipoUsuario !== 'docente') return false;
      const tieneRolSeccion = this.rolesDocente.some(
        r => r.cargo === 'docente_proyecto_grado' || r.cargo === 'docente_seccion' || r.cargo === 'docente'
      );
      return tieneRolSeccion || this.seccionesDocente.length > 0;
    },
    esDocenteComision() {
      if (this.tipoUsuario !== 'docente') return false;
      return this.rolesDocente.some(
        r => r.cargo === 'comision_jurado' || r.cargo === 'comision' || r.cargo === 'jurado'
      );
    },
    seccionSeleccionadaObj() {
      if (!this.seccionSeleccionadaId) return null;
      return this.seccionesDocente.find(s => s.id === this.seccionSeleccionadaId) || null;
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
    },
    estudiantesConPropuestasComision() {
      const gruposMap = new Map();

      for (const prop of this.propuestasComision) {
        const key = prop.estudiante_id;
        if (!gruposMap.has(key)) {
          gruposMap.set(key, {
            estudiante_id: key,
            nombreCompleto: prop.estudianteNombre || 'Estudiante',
            cedula: prop.estudianteCedula || '',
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
    limpiarContextoDocente() {
      this.seccionesDocente = [];
      this.fechasLimiteEdicion = {};
      this.editandoFechaSeccionId = null;
      this.guardandoFechaSeccionId = null;
      this.propuestasPrimerFiltro = [];
      this.seccionSeleccionadaId = null;
      this.estudianteSeleccionadoId = null;
      this.cargandoPropuestasDocente = false;
      this.evaluandoPropuestaId = null;
      this.observacionesDocente = {};
      this.propuestasComision = [];
      this.estudianteComisionSeleccionadoId = null;
      this.cargandoPropuestasComision = false;
      this.evaluandoComisionId = null;
      this.observacionesComision = {};
      this.mostrarHistorialDocente = false;
      this.cargandoHistorialDocente = false;
      this.estudiantesHistorialDocente = [];
      this.estudianteHistorialSeleccionadoId = null;
    },

    construirNumeracionSegura(lista = []) {
      if (
        window.AppUtils &&
        typeof window.AppUtils.construirMapaNumeracionPorEstudiante === 'function'
      ) {
        return window.AppUtils.construirMapaNumeracionPorEstudiante(lista);
      }

      const agrupadas = new Map();
      for (const prop of lista) {
        if (!agrupadas.has(prop.estudiante_id)) {
          agrupadas.set(prop.estudiante_id, []);
        }
        agrupadas.get(prop.estudiante_id).push(prop);
      }

      const mapaNumero = new Map();
      for (const [estudianteId, propsEst] of agrupadas.entries()) {
        const ordenadas = [...propsEst].sort(
          (a, b) => (Number(a?.id) || 0) - (Number(b?.id) || 0)
        );
        ordenadas.forEach((p, idx) => {
          mapaNumero.set(p.id, idx + 1);
        });
        agrupadas.set(
          estudianteId,
          ordenadas.map((p, idx) => ({
            ...p,
            numero_propuesta: idx + 1
          }))
        );
      }

      return { mapaNumero, agrupadas };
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
      }
    },

    seleccionarEstudiantePrimerFiltro(estudianteId) {
      this.estudianteSeleccionadoId =
        this.estudianteSeleccionadoId === estudianteId ? null : estudianteId;
    },

    seleccionarEstudianteComision(estudianteId) {
      this.estudianteComisionSeleccionadoId =
        this.estudianteComisionSeleccionadoId === estudianteId ? null : estudianteId;
    },

    async alternarHistorialDocente() {
      this.mostrarHistorialDocente = !this.mostrarHistorialDocente;
      this.errorDocente = '';

      if (this.mostrarHistorialDocente) {
        this.estudianteHistorialSeleccionadoId = null;
        await this.cargarHistorialTodosEstudiantesDocente();
      }
    },

    seleccionarEstudianteHistorial(estudianteId) {
      this.estudianteHistorialSeleccionadoId =
        this.estudianteHistorialSeleccionadoId === estudianteId ? null : estudianteId;
    },

    async cargarHistorialTodosEstudiantesDocente() {
      if (!this.seccionesDocente.length) {
        this.estudiantesHistorialDocente = [];
        return;
      }

      this.cargandoHistorialDocente = true;
      this.errorDocente = '';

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
          this.errorDocente = 'No se pudo cargar la lista de estudiantes para el historial.';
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
          this.errorDocente = 'No se pudo cargar el historial de propuestas.';
          return;
        }

        const { agrupadas: propuestasPorEstudiante } =
          this.construirNumeracionSegura(todasPropuestas || []);

        this.estudiantesHistorialDocente = estudiantesSec.map(est => ({
          id: est.id,
          seccion_id: est.seccion_id,
          nombreCompleto: `${est.nombre || ''} ${est.apellido || ''}`.trim() || 'Estudiante',
          cedula: est.cedula || '',
          codigoSeccion: mapaSecciones[est.seccion_id] || ('ID ' + est.seccion_id),
          propuestas: propuestasPorEstudiante.get(est.id) || []
        }));
      } finally {
        this.cargandoHistorialDocente = false;
      }
    },

    async cargarPropuestasPrimerFiltroDocente() {
      if (!this.seccionesDocente.length) {
        this.propuestasPrimerFiltro = [];
        this.estudianteSeleccionadoId = null;
        return;
      }

      this.cargandoPropuestasDocente = true;
      this.errorDocente = '';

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
          this.errorDocente = 'No se pudieron cargar los estudiantes de tus secciones.';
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
          console.error('Error consultando propuestas en primer filtro:', errProp);
          this.errorDocente = 'No se pudieron cargar las propuestas en primer filtro.';
          return;
        }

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
            codigoSeccion: estInfo.codigoSeccion || ''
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
          console.error('Error evaluando propuesta en primer filtro:', error);
          this.errorDocente = `No se pudo actualizar la propuesta: ${error.message}`;
          return;
        }

        this.observacionesDocente[propuesta.id] = '';
        this.mensajeDocenteOk =
          decision === 'comision'
            ? `La propuesta "${propuesta.titulo}" fue enviada a Comisión (Segundo Filtro).`
            : `La propuesta "${propuesta.titulo}" fue rechazada con su motivo para el alumno.`;

        await this.cargarPropuestasPrimerFiltroDocente();
        if (this.esDocenteComision) {
          await this.cargarPropuestasComision();
        }
        if (this.mostrarHistorialDocente) {
          await this.cargarHistorialTodosEstudiantesDocente();
        }
      } finally {
        this.evaluandoPropuestaId = null;
      }
    },

    async cargarPropuestasComision() {
      this.cargandoPropuestasComision = true;
      this.errorDocente = '';

      try {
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

        const idsEstudiantes = [...new Set(propuestas.map(p => p.estudiante_id).filter(Boolean))];

        let mapaNumero = new Map();
        if (idsEstudiantes.length > 0) {
          const { data: todasDelEstudiante, error: errTodas } = await window.sbClient
            .from('propuestas')
            .select('id, estudiante_id, creado_en')
            .in('estudiante_id', idsEstudiantes)
            .order('id', { ascending: true });

          if (!errTodas && todasDelEstudiante) {
            mapaNumero = this.construirNumeracionSegura(todasDelEstudiante).mapaNumero;
          }
        }

        let estudiantesData = [];
        if (idsEstudiantes.length > 0) {
          const { data: estRows, error: errEst } = await window.sbClient
            .from('estudiantes')
            .select('id, nombre, apellido, cedula, seccion_id')
            .in('id', idsEstudiantes);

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
            .select('id, codigo_seccion')
            .in('id', idsSecciones);

          if (!errSec && seccionesData) {
            seccionesData.forEach(s => {
              mapaSecciones[s.id] = s.codigo_seccion;
            });
          }
        }

        const mapaEstudiantes = {};
        estudiantesData.forEach(est => {
          mapaEstudiantes[est.id] = {
            nombreCompleto: `${est.nombre || ''} ${est.apellido || ''}`.trim() || 'Estudiante',
            cedula: est.cedula || '',
            codigoSeccion: mapaSecciones[est.seccion_id] || (est.seccion_id ? `ID ${est.seccion_id}` : '')
          };
        });

        this.propuestasComision = propuestas.map(p => {
          const estInfo = mapaEstudiantes[p.estudiante_id] || {};
          if (this.observacionesComision[p.id] === undefined) {
            this.observacionesComision[p.id] = p.observacion_comision || '';
          }
          return {
            ...p,
            numero_propuesta: mapaNumero.get(p.id) || 1,
            estudianteNombre: estInfo.nombreCompleto || 'Estudiante',
            estudianteCedula: estInfo.cedula || '',
            codigoSeccion: estInfo.codigoSeccion || ''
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
        this.cargandoPropuestasComision = false;
      }
    },

    async evaluarPropuestaComision(propuesta, estatusFinal) {
      this.errorDocente = '';
      this.mensajeDocenteOk = '';

      const obs = (this.observacionesComision[propuesta.id] || '').trim();
      if ((estatusFinal === 'aprobado_con_modificacion' || estatusFinal === 'rechazado') && !obs) {
        this.errorDocente = 'Debes registrar la observación de la comisión al aprobar con modificación o rechazar una propuesta.';
        return;
      }

      const mapaVotos = {
        aprobado: 'aprobar',
        aprobado_con_modificacion: 'aprobar_con_modificacion',
        rechazado: 'rechazado'
      };

      this.evaluandoComisionId = propuesta.id;
      try {
        const payload = {
          estatus: estatusFinal,
          etapa_actual: 'finalizado',
          fase_votacion: 'segundo_filtro',
          voto: mapaVotos[estatusFinal] || 'rechazado',
          jurado_id: this.usuarioAuth?.id || null,
          observacion_comision: obs || null,
          actualizado_en: new Date().toISOString()
        };

        const { error } = await window.sbClient
          .from('propuestas')
          .update(payload)
          .eq('id', propuesta.id);

        if (error) {
          console.error('Error evaluando propuesta en comisión:', error);
          this.errorDocente = `No se pudo guardar el dictamen de comisión: ${error.message}`;
          return;
        }

        this.observacionesComision[propuesta.id] = '';
        this.mensajeDocenteOk =
          window.AppUtils && typeof window.AppUtils.textoEstatus === 'function'
            ? `Dictamen registrado (${window.AppUtils.textoEstatus(estatusFinal)}) para la propuesta "${propuesta.titulo}".`
            : `Dictamen registrado para la propuesta "${propuesta.titulo}".`;

        await this.cargarPropuestasComision();
        if (this.mostrarHistorialDocente) {
          await this.cargarHistorialTodosEstudiantesDocente();
        }
      } finally {
        this.evaluandoComisionId = null;
      }
    }
  }
};