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
      votosPorPropuestaDocente: {},
      votacionesAbiertasPropuesta: {},
      mostrarHistorialDocente: false,
      seccionHistorialId: null,
      cargandoHistorialDocente: false,
      estudiantesHistorialDocente: [],
      estudianteHistorialSeleccionadoId: null,
      alternandoLikeId: null,
      cargandoTrabajoGrado: false,
      estudiantesTrabajoGrado: [],
      estudianteTrabajoGradoSeleccionadoId: null
    };
  },

  computed: {
    esDocenteDeSeccion() {
      if (this.tipoUsuario !== 'docente') return false;
      const rolesVigentes =
        this.periodoActivoId !== null && this.periodoActivoId !== undefined
          ? this.rolesDocente.filter(r => Number(r.periodo_id) === Number(this.periodoActivoId))
          : this.rolesDocente;

      const seccionesVigentes =
        this.periodoActivoId !== null && this.periodoActivoId !== undefined
          ? this.seccionesDocente.filter(s => Number(s.periodo_id) === Number(this.periodoActivoId))
          : this.seccionesDocente;

      const tieneRolSeccion = rolesVigentes.some(
        r => r.cargo === 'docente_proyecto_grado' || r.cargo === 'docente_seccion' || r.cargo === 'docente'
      );
      return tieneRolSeccion || seccionesVigentes.length > 0;
    },
    esDocenteComision() {
      if (this.tipoUsuario !== 'docente') return false;
      const rolesVigentes =
        this.periodoActivoId !== null && this.periodoActivoId !== undefined
          ? this.rolesDocente.filter(r => Number(r.periodo_id) === Number(this.periodoActivoId))
          : this.rolesDocente;

      return rolesVigentes.some(
        r => r.cargo === 'comision_jurado' || r.cargo === 'comision' || r.cargo === 'jurado'
      );
    },
    esDocenteTrabajoGrado() {
      if (this.tipoUsuario !== 'docente') return false;
      const rolesVigentes =
        this.periodoActivoId !== null && this.periodoActivoId !== undefined
          ? this.rolesDocente.filter(r => Number(r.periodo_id) === Number(this.periodoActivoId))
          : this.rolesDocente;

      return rolesVigentes.some(r => r.cargo === 'docente_trabajo_grado');
    },
    periodoAcademicoVisible() {
      if (typeof this.periodoActivoCodigo === 'string' && this.periodoActivoCodigo.trim()) {
        return this.periodoActivoCodigo.trim();
      }
      if (this.periodoActivoId !== null && this.periodoActivoId !== undefined) {
        return this.obtenerNombrePeriodoPorId(this.periodoActivoId);
      }
      return 'Vigente';
    },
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

  watch: {
    seccionesDocente: {
      handler(nuevasSecciones) {
        if (!Array.isArray(nuevasSecciones) || nuevasSecciones.length === 0) {
          this.estudiantesHistorialDocente = [];
          return;
        }
        this.cargarHistorialTodosEstudiantesDocente({ silencioso: true });
      },
      immediate: true
    }
  },

  methods: {
    obtenerNombrePeriodoPorId(periodoId) {
      if (periodoId === null || periodoId === undefined || periodoId === '') {
        return '';
      }

      const colecciones = [
        this.periodosAcademicos,
        this.periodos,
        this.listaPeriodos
      ].filter(Array.isArray);

      for (const lista of colecciones) {
        const encontrado = lista.find(p => Number(p?.id) === Number(periodoId));
        if (encontrado) {
          const etiqueta =
            encontrado.nombre ||
            encontrado.codigo ||
            encontrado.periodo ||
            encontrado.etiqueta ||
            encontrado.descripcion;
          if (etiqueta && String(etiqueta).trim()) {
            return String(etiqueta).trim();
          }
        }
      }

      return `ID ${periodoId}`;
    },

    obtenerInicialesEstudiante(nombreCompleto = '') {
      const partes = String(nombreCompleto || '')
        .trim()
        .split(/\s+/)
        .filter(Boolean);
      if (partes.length === 0) return 'ES';
      if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
      return `${partes[0][0] || ''}${partes[partes.length - 1][0] || ''}`.toUpperCase();
    },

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
      this.votosPorPropuestaDocente = {};
      this.votacionesAbiertasPropuesta = {};
      this.mostrarHistorialDocente = false;
      this.seccionHistorialId = null;
      this.cargandoHistorialDocente = false;
      this.estudiantesHistorialDocente = [];
      this.estudianteHistorialSeleccionadoId = null;
      this.alternandoLikeId = null;
      this.cargandoTrabajoGrado = false;
      this.estudiantesTrabajoGrado = [];
      this.estudianteTrabajoGradoSeleccionadoId = null;
    },

    seleccionarEstudianteTrabajoGrado(estudianteId) {
      this.estudianteTrabajoGradoSeleccionadoId =
        this.estudianteTrabajoGradoSeleccionadoId === estudianteId ? null : estudianteId;
    },

    obtenerVotosComisionParaDocente(propuestaId) {
      if (!this.esDocenteDeSeccion) return [];
      return this.votosPorPropuestaDocente[propuestaId] || [];
    },

    alternarVotacionesPropuesta(propuestaId) {
      this.votacionesAbiertasPropuesta[propuestaId] =
        !this.votacionesAbiertasPropuesta[propuestaId];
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
    },

    seleccionarEstudianteHistorial(estudianteId) {
      this.estudianteHistorialSeleccionadoId =
        this.estudianteHistorialSeleccionadoId === estudianteId ? null : estudianteId;
    },

    async cargarPropuestasAprobadasTrabajoGrado() {
      if (!this.esDocenteTrabajoGrado) {
        this.estudiantesTrabajoGrado = [];
        return;
      }

      this.cargandoTrabajoGrado = true;
      this.errorDocente = '';

      try {
        const { data: aprobadasDefensa, error: errProp } = await window.sbClient
          .from('propuestas')
          .select('*')
          .eq('etapa_actual', 'defensa_presencial')
          .eq('estatus', 'aprobado')
          .order('id', { ascending: true });

        if (errProp) {
          console.error('Error cargando propuestas aprobadas en defensa presencial:', errProp);
          this.errorDocente = `No se pudieron cargar las propuestas aprobadas en defensa presencial: ${errProp.message}`;
          return;
        }

        if (!aprobadasDefensa || aprobadasDefensa.length === 0) {
          this.estudiantesTrabajoGrado = [];
          return;
        }

        const idsEstudiantes = [
          ...new Set(aprobadasDefensa.map(p => p.estudiante_id).filter(Boolean))
        ];

        const { data: estudiantesRows, error: errEst } = await window.sbClient
          .from('estudiantes')
          .select('id, nombre, apellido, cedula, seccion_id')
          .in('id', idsEstudiantes)
          .order('apellido', { ascending: true });

        if (errEst) {
          console.error('Error cargando estudiantes para docente de trabajo de grado:', errEst);
          this.errorDocente = `No se pudieron cargar los datos de los estudiantes: ${errEst.message}`;
          return;
        }

        const idsSecciones = [
          ...new Set((estudiantesRows || []).map(e => e.seccion_id).filter(Boolean))
        ];

        const mapaSecciones = {};
        if (idsSecciones.length > 0) {
          const { data: seccionesRows, error: errSec } = await window.sbClient
            .from('secciones')
            .select('id, codigo_seccion')
            .in('id', idsSecciones);

          if (!errSec && seccionesRows) {
            seccionesRows.forEach(s => {
              mapaSecciones[s.id] = s.codigo_seccion;
            });
          }
        }

        let mapaNumero = new Map();
        const { data: todasPropEst, error: errTodas } = await window.sbClient
          .from('propuestas')
          .select('id, estudiante_id')
          .in('estudiante_id', idsEstudiantes)
          .order('id', { ascending: true });

        if (!errTodas && Array.isArray(todasPropEst) && todasPropEst.length > 0) {
          mapaNumero = this.construirNumeracionSegura(todasPropEst).mapaNumero;
        }

        const mapaEstudiantes = new Map();
        (estudiantesRows || []).forEach(est => {
          mapaEstudiantes.set(est.id, {
            estudiante_id: est.id,
            nombreCompleto: `${est.nombre || ''} ${est.apellido || ''}`.trim() || 'Estudiante',
            cedula: est.cedula || '',
            codigoSeccion: est.seccion_id ? (mapaSecciones[est.seccion_id] || '') : '',
            propuestas: []
          });
        });

        aprobadasDefensa.forEach((prop, idx) => {
          const estInfo = mapaEstudiantes.get(prop.estudiante_id);
          if (!estInfo) return;
          estInfo.propuestas.push({
            ...prop,
            numero_propuesta: mapaNumero.get(prop.id) || (idx + 1)
          });
        });

        this.estudiantesTrabajoGrado = Array.from(mapaEstudiantes.values()).filter(
          est => est.propuestas.length > 0
        );
      } finally {
        this.cargandoTrabajoGrado = false;
      }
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
          console.error('Error consultando propuestas en propuestas pendientes:', errProp);
          this.errorDocente = 'No se pudieron cargar las propuestas pendientes.';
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

        this.observacionesDocente[propuesta.id] = '';
        this.mensajeDocenteOk =
          decision === 'comision'
            ? `La propuesta "${propuesta.titulo}" fue enviada a Comisión (Segundo Filtro).`
            : `La propuesta "${propuesta.titulo}" fue rechazada con su motivo para el alumno.`;

        await this.cargarPropuestasPrimerFiltroDocente();
        if (this.esDocenteComision) {
          await this.cargarPropuestasComision();
        }
        await this.cargarHistorialTodosEstudiantesDocente({ silencioso: !this.mostrarHistorialDocente });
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

        const idsPropuestas = propuestas.map(p => p.id);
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

        const propuestasVisiblesJurado = propuestas.filter(p => {
          const votoPrevio = mapaMiVoto[p.id];
          if (!votoPrevio) return true;
          return votoPrevio.voto === 'aprobar';
        });

        if (propuestasVisiblesJurado.length === 0) {
          this.propuestasComision = [];
          this.estudianteComisionSeleccionadoId = null;
          return;
        }

        const idsEstudiantes = [
          ...new Set(propuestasVisiblesJurado.map(p => p.estudiante_id).filter(Boolean))
        ];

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
            periodoId: secInfo?.periodo_id || null
          };
        });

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
        this.cargandoPropuestasComision = false;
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
        this.mensajeDocenteOk = estadoActual
          ? `Marcaste "Me gusta" a la propuesta "${propuesta.titulo}".`
          : `Quitaste tu "Me gusta" de la propuesta "${propuesta.titulo}".`;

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

      if (!this.usuarioAuth?.id) {
        this.errorDocente = 'No se pudo identificar al miembro de la comisión.';
        return;
      }

      if (propuesta.miVoto) {
        this.errorDocente = 'Ya confirmaste tu voto en esta propuesta en segundo filtro y no es posible realizar otro voto.';
        return;
      }

      const obs = (this.observacionesComision[propuesta.id] || '').trim();
      if ((estatusFinal === 'rechazado' || estatusFinal === 'aprobado_con_modificacion') && !obs) {
        this.errorDocente =
          estatusFinal === 'aprobado_con_modificacion'
            ? 'Debes registrar las modificaciones solicitadas al emitir un voto de aprobación con modificación.'
            : 'Debes registrar la observación al emitir un voto de rechazo.';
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

        const { data: resultado, error: errResolver } = await window.sbClient.rpc(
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

        const estatusResuelto = resultado?.estatus_resuelto || null;
        const mayoria = resultado?.mayoria_necesaria || 1;
        const total = resultado?.total_jurados || 1;
        const totalVotos = resultado?.total_votos || 0;

        const textoMiVoto =
          votoEmitido === 'aprobar'
            ? 'Aprobar'
            : votoEmitido === 'aprobar_con_modificacion'
              ? 'Aprobar con modificación'
              : 'Rechazar';

        const textoDictamen =
          estatusResuelto === 'aprobado'
            ? 'APROBADA'
            : estatusResuelto === 'aprobado_con_modificacion'
              ? 'APROBADA CON MODIFICACIÓN'
              : 'RECHAZADA';

        if (estatusResuelto) {
          this.mensajeDocenteOk =
            `Todos los miembros de la comisión han votado (${totalVotos}/${total}). Con mayoría de ${mayoria} de ${total}, la propuesta "${propuesta.titulo}" quedó ${textoDictamen}.`;
        } else {
          this.mensajeDocenteOk =
            `Tu voto (${textoMiVoto}) fue registrado de forma confidencial (${totalVotos} de ${total} votos emitidos). La propuesta se resolverá por mayoría (${mayoria} de ${total}) una vez que voten todos los miembros de la comisión.`;
        }

        if (votoEmitido !== 'aprobar') {
          this.observacionesComision[propuesta.id] = '';
        }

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