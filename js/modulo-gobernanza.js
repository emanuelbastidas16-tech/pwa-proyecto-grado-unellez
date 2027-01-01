window.ModuloGobernanza = {
  data() {
    return {
      periodosAcademicos: [],
      periodoSuperusuarioId: null,
      periodoSubprogramaId: null,
      periodoJefeProgramaId: null,
      nuevoCodigoPeriodo: '',
      creandoPeriodo: false,
      actualizandoPeriodoId: null,
      todosDocentes: [],
      todasAsignacionesRoles: [],
      seccionesSubprograma: [],
      todosEstudiantesGobernanza: [],
      todasPropuestasGobernanza: [],
      reasignacionDocenteSeccion: {},
      guardandoSeccionSubprograma: false,
      actualizandoSeccionId: null,
      formNuevaSeccion: {
        codigo_seccion: '',
        docente_id: '',
        fecha_limite: ''
      },
      cargandoGobernanza: false,
      procesandoRolDocenteId: null,
      filtroBusquedaDocente: '',
      filtroBusquedaJefeDocente: '',
      filtroCargoJefeDocente: 'todos',
      cargoExtraSeleccionado: {},
      mostrarModalCrearPeriodo: false,
      mostrarTodosPeriodosSubprograma: false,
      filtroCargoDocente: 'todos',
      paginaDocentesGobernanza: 1,
      tamanoPaginaDocentesGobernanza: 5,
      docenteModalCargos: null,
      mostrarModalCrearSeccion: false,
      seccionModalReasignar: null
    };
  },

  computed: {
    esSuperusuario() {
      return this.tipoUsuario === 'docente' && Boolean(this.perfilDocente?.es_superusuario);
    },
    esJefePrograma() {
      if (this.tipoUsuario !== 'docente') return false;
      return this.rolesDocente.some(r => r.cargo === 'jefe_programa');
    },
    esJefeSubprograma() {
      if (this.tipoUsuario !== 'docente') return false;
      return this.rolesDocente.some(r => r.cargo === 'jefe_subprograma');
    },
    docentesFiltradosGobernanza() {
      const q = (this.filtroBusquedaDocente || '').trim().toLowerCase();
      if (!q) return this.todosDocentes;
      return this.todosDocentes.filter(doc => {
        const nombre = `${doc.nombre || ''} ${doc.apellido || ''}`.toLowerCase();
        const cedula = (doc.cedula || '').toLowerCase();
        const correo = (doc.correo || '').toLowerCase();
        return nombre.includes(q) || cedula.includes(q) || correo.includes(q);
      });
    },
    periodoSubprogramaActual() {
      if (!this.periodoSubprogramaId) return null;
      return (this.periodosAcademicos || []).find(
        p => Number(p.id) === Number(this.periodoSubprogramaId)
      ) || null;
    },

    conteosFiltroDocentesGobernanza() {
      const lista = Array.isArray(this.todosDocentes) ? this.todosDocentes : [];
      const periodoId = this.periodoSubprogramaId;
      let proyecto = 0;
      let trabajo = 0;
      let comision = 0;
      let sinCargo = 0;

      lista.forEach(doc => {
        const roles = this.obtenerRolesDeDocenteEnPeriodo(doc.id, periodoId);
        if (roles.length === 0) sinCargo += 1;
        if (roles.some(r => r.cargo === 'docente_proyecto_grado')) proyecto += 1;
        if (roles.some(r => r.cargo === 'docente_trabajo_grado')) trabajo += 1;
        if (roles.some(r => r.cargo === 'comision_jurado')) comision += 1;
      });

      return {
        todos: lista.length,
        proyecto,
        trabajo,
        comision,
        sinCargo
      };
    },

    docentesFiltradosPorCargoGobernanza() {
      const base = Array.isArray(this.docentesFiltradosGobernanza)
        ? this.docentesFiltradosGobernanza
        : [];
      const filtro = this.filtroCargoDocente || 'todos';
      const periodoId = this.periodoSubprogramaId;

      if (filtro === 'todos') return base;

      return base.filter(doc => {
        const roles = this.obtenerRolesDeDocenteEnPeriodo(doc.id, periodoId);
        if (filtro === 'sin_cargo') return roles.length === 0;
        if (filtro === 'proyecto') return roles.some(r => r.cargo === 'docente_proyecto_grado');
        if (filtro === 'trabajo') return roles.some(r => r.cargo === 'docente_trabajo_grado');
        if (filtro === 'comision') return roles.some(r => r.cargo === 'comision_jurado');
        return true;
      });
    },

    totalPaginasDocentesGobernanza() {
      const total = this.docentesFiltradosPorCargoGobernanza.length;
      return Math.max(1, Math.ceil(total / this.tamanoPaginaDocentesGobernanza));
    },

    docentesPaginadosGobernanza() {
      const lista = this.docentesFiltradosPorCargoGobernanza;
      const paginaSegura = Math.min(
        Math.max(1, this.paginaDocentesGobernanza),
        this.totalPaginasDocentesGobernanza
      );
      const inicio = (paginaSegura - 1) * this.tamanoPaginaDocentesGobernanza;
      return lista.slice(inicio, inicio + this.tamanoPaginaDocentesGobernanza);
    },

    conteosDocentesJefePrograma() {
      const lista = Array.isArray(this.todosDocentes) ? this.todosDocentes : [];
      const periodoId = this.periodoConsultaJefeProgramaId;
      let subprograma = 0;
      let proyecto = 0;
      let comision = 0;
      let sinCargo = 0;

      lista.forEach(doc => {
        const roles = this.obtenerRolesDeDocenteEnPeriodo(doc.id, periodoId);
        if (roles.length === 0 && !doc.es_superusuario) sinCargo += 1;
        if (roles.some(r => r.cargo === 'jefe_subprograma')) subprograma += 1;
        if (roles.some(r => r.cargo === 'docente_proyecto_grado')) proyecto += 1;
        if (roles.some(r => r.cargo === 'comision_jurado')) comision += 1;
      });

      return {
        todos: lista.length,
        subprograma,
        proyecto,
        comision,
        sinCargo
      };
    },

    docentesFiltradosJefePrograma() {
      const q = (this.filtroBusquedaJefeDocente || '').trim().toLowerCase();
      const filtro = this.filtroCargoJefeDocente || 'todos';
      const periodoId = this.periodoConsultaJefeProgramaId;

      return (this.todosDocentes || []).filter(doc => {
        if (q) {
          const texto = `${doc.nombre || ''} ${doc.apellido || ''} ${doc.cedula || ''} ${doc.correo || ''}`.toLowerCase();
          if (!texto.includes(q)) return false;
        }
        const roles = this.obtenerRolesDeDocenteEnPeriodo(doc.id, periodoId);
        if (filtro === 'subprograma') return roles.some(r => r.cargo === 'jefe_subprograma');
        if (filtro === 'proyecto') return roles.some(r => r.cargo === 'docente_proyecto_grado');
        if (filtro === 'comision') return roles.some(r => r.cargo === 'comision_jurado');
        if (filtro === 'sin_cargo') return roles.length === 0 && !doc.es_superusuario;
        return true;
      });
    },
    
    docentesProyectoGradoDisponibles() {
      const idsConRol = new Set(
        this.todasAsignacionesRoles
          .filter(
            r =>
              Number(r.periodo_id) === Number(this.periodoSubprogramaId) &&
              r.cargo === 'docente_proyecto_grado'
          )
          .map(r => r.docente_id)
      );
      if (idsConRol.size > 0) {
        return this.todosDocentes.filter(d => idsConRol.has(d.id));
      }
      return this.todosDocentes;
    },
    periodosVisiblesSubprograma() {
      const lista = Array.isArray(this.periodosAcademicos) ? this.periodosAcademicos : [];
      if (this.mostrarTodosPeriodosSubprograma || lista.length <= 4) {
        return lista;
      }
      return lista.slice(0, 4);
    },
    seccionesDelPeriodoSubprograma() {
      if (!this.periodoSubprogramaId) return this.seccionesSubprograma;
      return this.seccionesSubprograma.filter(
        s => Number(s.periodo_id) === Number(this.periodoSubprogramaId)
      );
    },
    periodoConsultaJefeProgramaId() {
      return this.periodoJefeProgramaId || this.periodoActivoId || this.periodoSubprogramaId || null;
    },
    estadisticasJefePrograma() {
      const periodoId = this.periodoConsultaJefeProgramaId;

      const seccionesPeriodo = periodoId
        ? this.seccionesSubprograma.filter(s => Number(s.periodo_id) === Number(periodoId))
        : [...this.seccionesSubprograma];

      const idsSeccionesSet = new Set(seccionesPeriodo.map(s => Number(s.id)));

      const estudiantesPeriodo = this.todosEstudiantesGobernanza.filter(e =>
        idsSeccionesSet.has(Number(e.seccion_id))
      );

      const mapaEstSeccion = new Map();
      estudiantesPeriodo.forEach(e => {
        mapaEstSeccion.set(e.id, Number(e.seccion_id));
      });

      const propuestasPeriodo = this.todasPropuestasGobernanza.filter(p =>
        mapaEstSeccion.has(p.estudiante_id)
      );

      // Roles y docentes en el período
      const asignacionesPeriodo = periodoId
        ? this.todasAsignacionesRoles.filter(r => Number(r.periodo_id) === Number(periodoId))
        : [...this.todasAsignacionesRoles];

      const docentesConCargoSet = new Set(asignacionesPeriodo.map(r => r.docente_id));
      const totalDocentesRegistrados = this.todosDocentes.length;
      const docentesConCargoCount = this.todosDocentes.filter(
        d => docentesConCargoSet.has(d.id) || Boolean(d.es_superusuario)
      ).length;
      const docentesSinCargoCount = Math.max(0, totalDocentesRegistrados - docentesConCargoCount);

      const conteoCargos = {
        jefe_programa: 0,
        jefe_subprograma: 0,
        docente_proyecto_grado: 0,
        comision_jurado: 0,
        docente_trabajo_grado: 0
      };
      asignacionesPeriodo.forEach(r => {
        if (Object.prototype.hasOwnProperty.call(conteoCargos, r.cargo)) {
          conteoCargos[r.cargo] += 1;
        }
      });

      // Propuestas principales vs modificadas
      const totalPropuestas = propuestasPeriodo.length;
      const propuestasModificadas = propuestasPeriodo.filter(p => Boolean(p.propuesta_padre_id)).length;
      const propuestasPrincipales = totalPropuestas - propuestasModificadas;

      // Embudo por etapa actual (excluye propuestas rechazadas)
      const etapas = {
        primer_filtro: 0,
        segundo_filtro: 0,
        defensa_presencial: 0,
        finalizado: 0
      };

      // Dictámenes / estatus
      const estatus = {
        pendiente: 0,
        aprobado: 0,
        aprobado_con_modificacion: 0,
        rechazado: 0
      };

      // Cumplimiento de plazo
      let aTiempo = 0;
      let aDestiempo = 0;

      propuestasPeriodo.forEach(p => {
        const et = String(p.etapa_actual || 'primer_filtro');
        const st = String(p.estatus || 'pendiente');

        if (st !== 'rechazado') {
          if (Object.prototype.hasOwnProperty.call(etapas, et)) {
            etapas[et] += 1;
          } else {
            etapas.finalizado += 1;
          }
        }

        if (Object.prototype.hasOwnProperty.call(estatus, st)) {
          estatus[st] += 1;
        } else {
          estatus.pendiente += 1;
        }

        if (p.a_destiempo) {
          aDestiempo += 1;
        } else {
          aTiempo += 1;
        }
      });

      const pct = (valor, base) => (base > 0 ? Math.round((valor / base) * 100) : 0);

      // Defensa presencial (histórico completo vs pendientes/activas)
      const propuestasEnDefensa = propuestasPeriodo.filter(
        p => p.etapa_actual === 'defensa_presencial'
      );
      const defensaPendientes = propuestasEnDefensa.filter(p => p.estatus === 'pendiente').length;
      const defensaResueltas = propuestasEnDefensa.filter(p => p.estatus !== 'pendiente').length;

      // Solo propuestas activas en las 3 etapas visibles del cuadro
      const etapasActivas = {
        ...etapas,
        defensa_presencial: defensaPendientes
      };
      const totalEtapasActivas =
        etapasActivas.primer_filtro +
        etapasActivas.segundo_filtro +
        etapasActivas.defensa_presencial;

      // Desglose por sección
      const resumenSecciones = seccionesPeriodo.map(sec => {
        const secId = Number(sec.id);
        const estSec = estudiantesPeriodo.filter(e => Number(e.seccion_id) === secId);
        const idsEstSec = new Set(estSec.map(e => e.id));
        const propsSec = propuestasPeriodo.filter(p => idsEstSec.has(p.estudiante_id));

        const aprobadasSec = propsSec.filter(p => p.estatus === 'aprobado').length;
        const conModSec = propsSec.filter(p => p.estatus === 'aprobado_con_modificacion').length;
        const rechazadasSec = propsSec.filter(p => p.estatus === 'rechazado').length;
        const pendientesSec = propsSec.filter(p => p.estatus === 'pendiente').length;
        const enDefensaSec = propsSec.filter(
          p => p.etapa_actual === 'defensa_presencial' && p.estatus === 'pendiente'
        ).length;

        return {
          id: sec.id,
          codigo_seccion: sec.codigo_seccion,
          docenteNombre: this.obtenerNombreDocentePorId(sec.docente_id),
          fecha_limite: sec.fecha_limite,
          totalEstudiantes: estSec.length,
          totalPropuestas: propsSec.length,
          aprobadas: aprobadasSec,
          conModificacion: conModSec,
          rechazadas: rechazadasSec,
          pendientes: pendientesSec,
          enDefensa: enDefensaSec,
          tasaAprobacion: pct(aprobadasSec + conModSec, propsSec.length)
        };
      });

      return {
        totalSecciones: seccionesPeriodo.length,
        totalDocentesRegistrados,
        docentesConCargoCount,
        docentesSinCargoCount,
        conteoCargos,
        totalEstudiantes: estudiantesPeriodo.length,
        totalPropuestas,
        totalEtapasActivas,
        propuestasPrincipales,
        propuestasModificadas,
        etapas: {
          ...etapasActivas,
          pctPrimerFiltro: pct(etapasActivas.primer_filtro, totalEtapasActivas),
          pctSegundoFiltro: pct(etapasActivas.segundo_filtro, totalEtapasActivas),
          pctDefensa: pct(etapasActivas.defensa_presencial, totalEtapasActivas),
          pctFinalizado: 0
        },
        estatus: {
          ...estatus,
          pctAprobado: pct(estatus.aprobado, totalPropuestas),
          pctModificacion: pct(estatus.aprobado_con_modificacion, totalPropuestas),
          pctRechazado: pct(estatus.rechazado, totalPropuestas),
          pctPendiente: pct(estatus.pendiente, totalPropuestas),
          tasaAprobacionGlobal: pct(estatus.aprobado + estatus.aprobado_con_modificacion, totalPropuestas)
        },
        plazos: {
          aTiempo,
          aDestiempo,
          pctATiempo: pct(aTiempo, totalPropuestas),
          pctADestiempo: pct(aDestiempo, totalPropuestas)
        },
        defensa: {
          total: propuestasEnDefensa.length,
          pendientes: defensaPendientes,
          resueltas: defensaResueltas
        },
        resumenSecciones
      };
    }
  },

  methods: {
    limpiarContextoGobernanza() {
      this.periodosAcademicos = [];
      this.periodoSuperusuarioId = null;
      this.periodoSubprogramaId = null;
      this.periodoJefeProgramaId = null;
      this.nuevoCodigoPeriodo = '';
      this.creandoPeriodo = false;
      this.actualizandoPeriodoId = null;
      this.todosDocentes = [];
      this.todasAsignacionesRoles = [];
      this.seccionesSubprograma = [];
      this.todosEstudiantesGobernanza = [];
      this.todasPropuestasGobernanza = [];
      this.reasignacionDocenteSeccion = {};
      this.guardandoSeccionSubprograma = false;
      this.actualizandoSeccionId = null;
      this.formNuevaSeccion = {
        codigo_seccion: '',
        docente_id: '',
        fecha_limite: ''
      };
      this.cargandoGobernanza = false;
      this.procesandoRolDocenteId = null;
      this.filtroBusquedaDocente = '';
      this.filtroBusquedaJefeDocente = '';
      this.filtroCargoJefeDocente = 'todos';
      this.cargoExtraSeleccionado = {};
      this.mostrarModalCrearSeccion = false;
      this.seccionModalReasignar = null;
    },

    seleccionarFiltroCargoJefeDocente(filtro) {
      this.filtroCargoJefeDocente = filtro;
    },

    abrirModalCrearPeriodo() {
      this.mostrarModalCrearPeriodo = true;
    },

    cerrarModalCrearPeriodo() {
      if (this.creandoPeriodo) return;
      this.mostrarModalCrearPeriodo = false;
    },

    async confirmarCrearPeriodoModal() {
      if (!this.nuevoCodigoPeriodo || this.creandoPeriodo) return;
      await this.crearPeriodoAcademico();
      if (!this.errorGobernanza && !this.errorDocente) {
        this.mostrarModalCrearPeriodo = false;
      }
    },

    etiquetaCargoSegura(cargo) {
      if (window.AppUtils && typeof window.AppUtils.textoCargo === 'function') {
        return window.AppUtils.textoCargo(cargo);
      }
      const mapa = {
        jefe_programa: 'Jefe de Programa',
        jefe_subprograma: 'Jefe de Subprograma',
        docente_proyecto_grado: 'Docente de Proyecto de Grado',
        comision_jurado: 'Miembro de Comisión / Jurado',
        docente_trabajo_grado: 'Docente de Trabajo de Grado'
      };
      return mapa[cargo] || cargo;
    },

    tokenSeccionSeguro() {
      if (window.AppUtils && typeof window.AppUtils.generarTokenSeccion === 'function') {
        return window.AppUtils.generarTokenSeccion();
      }
      if (window.crypto && typeof window.crypto.randomUUID === 'function') {
        return window.crypto.randomUUID().replace(/-/g, '').slice(0, 16);
      }
      return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
    },

    obtenerNombreDocentePorId(docenteId) {
      const doc = this.todosDocentes.find(d => d.id === docenteId);
      if (!doc) return docenteId || 'Sin asignar';
      return `${doc.nombre || ''} ${doc.apellido || ''}`.trim() || doc.correo || docenteId;
    },

    obtenerRolesDeDocenteEnPeriodo(docenteId, periodoId) {
      if (!periodoId) return [];
      return this.todasAsignacionesRoles.filter(
        r => r.docente_id === docenteId && Number(r.periodo_id) === Number(periodoId)
      );
    },

    docenteTieneCargoEnPeriodo(docenteId, cargo, periodoId) {
      return this.obtenerRolesDeDocenteEnPeriodo(docenteId, periodoId).some(r => r.cargo === cargo);
    },

    seleccionarFiltroCargoDocente(filtro) {
      this.filtroCargoDocente = filtro;
      this.paginaDocentesGobernanza = 1;
    },

    obtenerTitulosDocente(docente) {
      if (!docente || typeof docente !== 'object') return [];

      const candidatos = [
        docente.titulos_academicos,
        docente.titulos,
        docente.formacion_academica,
        docente.estudios,
        docente.grado_academico,
        docente.nivel_academico
      ];

      const valor = candidatos.find(v => {
        if (Array.isArray(v)) return v.length > 0;
        if (typeof v === 'string') return v.trim().length > 0;
        return false;
      });

      if (!valor) return [];

      if (Array.isArray(valor)) {
        return valor
          .map(item => {
            if (typeof item === 'string') return item.trim();
            if (item && typeof item === 'object') {
              return String(item.titulo || item.nombre || item.grado || '').trim();
            }
            return '';
          })
          .filter(Boolean);
      }

      const texto = String(valor).trim();
      if ((texto.startsWith('[') && texto.endsWith(']')) || (texto.startsWith('{') && texto.endsWith('}'))) {
        try {
          const parsed = JSON.parse(texto);
          if (Array.isArray(parsed)) {
            return parsed
              .map(item => (typeof item === 'string' ? item.trim() : String(item?.titulo || item?.nombre || '').trim()))
              .filter(Boolean);
          }
        } catch (_) {
          // Si no es JSON válido, caer al separador de texto
        }
      }

      return texto
        .split(/\s*[;|•\n]+\s*|\s*,\s*(?=[A-ZÁÉÍÓÚÑ])/)
        .map(t => t.trim())
        .filter(Boolean);
    },

    cambiarPaginaDocentesGobernanza(delta) {
      const siguiente = this.paginaDocentesGobernanza + delta;
      if (siguiente >= 1 && siguiente <= this.totalPaginasDocentesGobernanza) {
        this.paginaDocentesGobernanza = siguiente;
      }
    },

    abrirModalGestionCargos(docente) {
      this.docenteModalCargos = docente || null;
    },

    cerrarModalGestionCargos() {
      if (this.procesandoRolDocenteId) return;
      this.docenteModalCargos = null;
    },

    obtenerAsignacionCargoDocente(docenteId, cargo, periodoId) {
      return this.obtenerRolesDeDocenteEnPeriodo(docenteId, periodoId).find(
        r => r.cargo === cargo
      ) || null;
    },

    clasePillCargo(cargo) {
      if (cargo === 'docente_proyecto_grado') return 'is-proyecto';
      if (cargo === 'docente_trabajo_grado') return 'is-trabajo';
      if (cargo === 'comision_jurado') return 'is-comision';
      return 'is-coordinacion';
    },

    async cargarDatosGobernanza(opciones = {}) {
      const silencioso = Boolean(opciones?.silencioso);

      if (silencioso && this._bloqueoCargaSilenciosa && this.periodosAcademicos.length > 0) {
        return;
      }

      if (!silencioso && !this._bloqueoCargaSilenciosa && this.periodosAcademicos.length === 0) {
        this.cargandoGobernanza = true;
      }
      if (!silencioso && !this._bloqueoCargaSilenciosa) {
        this.errorDocente = '';
      }

      try {
        const [resPeriodos, resDocentes, resRoles, resSecciones, resEstudiantes, resPropuestas] =
          await Promise.all([
            window.sbClient.from('periodos_academicos').select('*').order('id', { ascending: false }),
            window.sbClient.from('docentes').select('*').order('apellido', { ascending: true }),
            window.sbClient.from('asignaciones_roles').select('*').order('id', { ascending: true }),
            window.sbClient.from('secciones').select('*').order('id', { ascending: true }),
            window.sbClient.from('estudiantes').select('id, seccion_id'),
            window.sbClient
              .from('propuestas')
              .select('id, estudiante_id, etapa_actual, estatus, ronda, propuesta_padre_id, a_destiempo')
          ]);

        if (resPeriodos.error) {
          console.error('Error cargando períodos:', resPeriodos.error);
          if (!silencioso && !this._bloqueoCargaSilenciosa) {
            this.errorDocente = `No se pudieron cargar los períodos académicos: ${resPeriodos.error.message}`;
          }
          return;
        }

        if (resDocentes.error) {
          console.error('Error cargando docentes:', resDocentes.error);
          if (!silencioso && !this._bloqueoCargaSilenciosa) {
            this.errorDocente = `No se pudo cargar la lista de docentes: ${resDocentes.error.message}`;
          }
          return;
        }

        if (resRoles.error) {
          console.error('Error cargando asignaciones_roles:', resRoles.error);
          if (!silencioso && !this._bloqueoCargaSilenciosa) {
            this.errorDocente = `No se pudieron cargar las asignaciones de roles: ${resRoles.error.message}`;
          }
          return;
        }

        if (resSecciones.error) {
          console.warn('No se pudieron cargar todas las secciones para gobernanza:', resSecciones.error);
        }
        if (resEstudiantes.error) {
          console.warn('No se pudieron cargar los estudiantes para estadísticas:', resEstudiantes.error);
        }
        if (resPropuestas.error) {
          console.warn('No se pudieron cargar las propuestas para estadísticas:', resPropuestas.error);
        }

        this.periodosAcademicos = resPeriodos.data || [];
        this.todosDocentes = resDocentes.data || [];
        this.todasAsignacionesRoles = resRoles.data || [];
        this.seccionesSubprograma = resSecciones.data || [];
        this.todosEstudiantesGobernanza = resEstudiantes.data || [];
        this.todasPropuestasGobernanza = resPropuestas.data || [];

        const periodoActivo = this.periodosAcademicos.find(p => p.activo) || this.periodosAcademicos[0] || null;
        if (!this.periodoSuperusuarioId && periodoActivo) {
          this.periodoSuperusuarioId = periodoActivo.id;
        }
        if (!this.periodoSubprogramaId && periodoActivo) {
          this.periodoSubprogramaId = periodoActivo.id;
        }
        if (!this.periodoJefeProgramaId && periodoActivo) {
          this.periodoJefeProgramaId = periodoActivo.id;
        }

        this.todosDocentes.forEach(doc => {
          if (!this.cargoExtraSeleccionado[doc.id]) {
            this.cargoExtraSeleccionado[doc.id] = 'docente_trabajo_grado';
          }
        });

        this.seccionesSubprograma.forEach(sec => {
          if (!this.reasignacionDocenteSeccion[sec.id]) {
            this.reasignacionDocenteSeccion[sec.id] = sec.docente_id;
          }
        });
      } finally {
        this.cargandoGobernanza = false;
      }
    },

    async crearPeriodoAcademico() {
      this.errorDocente = '';
      this.mensajeDocenteOk = '';

      const codigo = (this.nuevoCodigoPeriodo || '').trim();
      if (!codigo) {
        this.errorDocente = 'Debes indicar el código del nuevo período académico (ej. 2027-I).';
        return;
      }

      this.creandoPeriodo = true;
      try {
        const { error: errDesactivar } = await window.sbClient
          .from('periodos_academicos')
          .update({ activo: false })
          .eq('activo', true);

        if (errDesactivar) {
          console.error('Error desactivando períodos anteriores:', errDesactivar);
          this.errorDocente = `No se pudo desactivar el período anterior: ${errDesactivar.message}`;
          return;
        }

        const { data, error } = await window.sbClient
          .from('periodos_academicos')
          .insert([{ codigo, activo: true }])
          .select()
          .single();

        if (error) {
          console.error('Error creando período académico:', error);
          this.errorDocente = `No se pudo crear el período académico: ${error.message}`;
          return;
        }

        this.nuevoCodigoPeriodo = '';
        this.periodosAcademicos = [
          data,
          ...this.periodosAcademicos.map(p => ({ ...p, activo: false }))
        ];
        if (data?.id) {
          this.periodoSubprogramaId = data.id;
          this.periodoSuperusuarioId = data.id;
          this.periodoJefeProgramaId = data.id;
        }
        this.mensajeDocenteOk = `Período académico "${codigo}" creado y establecido como el único período activo.`;

        await this.cargarDatosGobernanza({ silencioso: true });
        if (this.usuarioAuth?.id && typeof this.cargarPerfilYContexto === 'function') {
          await this.cargarPerfilYContexto(this.usuarioAuth.id);
        }
      } finally {
        this.creandoPeriodo = false;
      }
    },

    async alternarEstadoPeriodo(periodo) {
      this.errorDocente = '';

      if (!periodo?.id) return;

      if (periodo.activo) {
        this.errorDocente = `El período "${periodo.codigo}" ya está activo. Solo puede haber un período activo a la vez; para cambiarlo, activa otro período.`;
        return;
      }

      this.actualizandoPeriodoId = periodo.id;
      this._bloqueoCargaSilenciosa = true;
      try {
        const { error: errDesactivar } = await window.sbClient
          .from('periodos_academicos')
          .update({ activo: false })
          .neq('id', periodo.id)
          .eq('activo', true);

        if (errDesactivar) {
          console.error('Error desactivando otros períodos:', errDesactivar);
          this.errorDocente = `No se pudo desactivar el período anterior: ${errDesactivar.message}`;
          return;
        }

        const { error: errActivar } = await window.sbClient
          .from('periodos_academicos')
          .update({ activo: true })
          .eq('id', periodo.id);

        if (errActivar) {
          console.error('Error activando el período seleccionado:', errActivar);
          this.errorDocente = `No se pudo activar el período "${periodo.codigo}": ${errActivar.message}`;
          return;
        }

        this.periodosAcademicos = this.periodosAcademicos.map(p => ({
          ...p,
          activo: Number(p.id) === Number(periodo.id)
        }));
        this.periodoSubprogramaId = periodo.id;
        this.periodoSuperusuarioId = periodo.id;
        this.periodoJefeProgramaId = periodo.id;

        if (this.usuarioAuth?.id && typeof this.cargarPerfilYContexto === 'function') {
          await this.cargarPerfilYContexto(this.usuarioAuth.id);
        }
        await this.cargarDatosGobernanza({ silencioso: false });
      } finally {
        this._bloqueoCargaSilenciosa = false;
        this.actualizandoPeriodoId = null;
      }
    },

    async asignarCargoGobernanza(docente, cargo, periodoId) {
      this.errorDocente = '';
      this.mensajeDocenteOk = '';

      if (!periodoId) {
        this.errorDocente = 'Debes seleccionar un período académico antes de asignar un cargo.';
        return;
      }

      if (!cargo) {
        this.errorDocente = 'Selecciona un cargo válido para asignar.';
        return;
      }

      if (this.docenteTieneCargoEnPeriodo(docente.id, cargo, periodoId)) {
        this.errorDocente = `${docente.nombre} ${docente.apellido} ya tiene el cargo "${this.etiquetaCargoSegura(cargo)}" en este período.`;
        return;
      }

      this.procesandoRolDocenteId = docente.id;
      try {
        const { error } = await window.sbClient
          .from('asignaciones_roles')
          .insert([{
            docente_id: docente.id,
            periodo_id: periodoId,
            cargo
          }]);

        if (error) {
          console.error('Error asignando cargo:', error);
          this.errorDocente = `No se pudo asignar el cargo: ${error.message}`;
          return;
        }

        this.mensajeDocenteOk = `Cargo "${this.etiquetaCargoSegura(cargo)}" asignado a ${docente.nombre} ${docente.apellido}.`;
        await this.cargarDatosGobernanza();

        if (docente.id === this.usuarioAuth?.id) {
          await this.cargarPerfilYContexto(this.usuarioAuth.id);
        }
      } finally {
        this.procesandoRolDocenteId = null;
      }
    },

    async revocarAsignacionRol(asignacion, docente) {
      this.errorDocente = '';
      this.mensajeDocenteOk = '';

      this.procesandoRolDocenteId = asignacion.docente_id;
      try {
        const { error } = await window.sbClient
          .from('asignaciones_roles')
          .delete()
          .eq('id', asignacion.id);

        if (error) {
          console.error('Error revocando rol:', error);
          this.errorDocente = `No se pudo quitar el cargo: ${error.message}`;
          return;
        }

        const nombreDoc = docente ? `${docente.nombre} ${docente.apellido}` : 'el docente';
        this.mensajeDocenteOk = `Se retiró el cargo "${this.etiquetaCargoSegura(asignacion.cargo)}" a ${nombreDoc}.`;
        await this.cargarDatosGobernanza();

        if (asignacion.docente_id === this.usuarioAuth?.id) {
          await this.cargarPerfilYContexto(this.usuarioAuth.id);
        }
      } finally {
        this.procesandoRolDocenteId = null;
      }
    },

    async crearSeccionSubprograma() {
      this.errorDocente = '';
      this.mensajeDocenteOk = '';

      const codigoSeccion = (this.formNuevaSeccion.codigo_seccion || '').trim();
      const docenteId = this.formNuevaSeccion.docente_id;

      if (!this.periodoSubprogramaId) {
        this.errorDocente = 'Debes seleccionar un período académico para crear la sección.';
        return;
      }

      if (!codigoSeccion) {
        this.errorDocente = 'Debes ingresar el código o nombre de la sección (ej. Sección 01).';
        return;
      }

      if (!docenteId) {
        this.errorDocente = 'Debes seleccionar el docente de proyecto de grado responsable de la sección.';
        return;
      }

      let fechaLimiteIso = null;
      if (this.formNuevaSeccion.fecha_limite) {
        const fechaObj = new Date(this.formNuevaSeccion.fecha_limite);
        if (Number.isNaN(fechaObj.getTime())) {
          this.errorDocente = 'La fecha límite ingresada para la sección no es válida.';
          return;
        }
        fechaLimiteIso = fechaObj.toISOString();
      }

      this.guardandoSeccionSubprograma = true;
      try {
        const payload = {
          codigo_seccion: codigoSeccion,
          periodo_id: this.periodoSubprogramaId,
          docente_id: docenteId,
          token_acceso: this.tokenSeccionSeguro(),
          fecha_limite: fechaLimiteIso
        };

        const { error } = await window.sbClient
          .from('secciones')
          .insert([payload]);

        if (error) {
          console.error('Error creando sección:', error);
          this.errorDocente = `No se pudo crear la sección: ${error.message}`;
          return;
        }

        this.formNuevaSeccion = {
          codigo_seccion: '',
          docente_id: '',
          fecha_limite: ''
        };
        this.mensajeDocenteOk = `Sección "${codigoSeccion}" creada y asignada correctamente.`;
        await this.cargarDatosGobernanza();

        if (docenteId === this.usuarioAuth?.id) {
          await this.cargarPerfilYContexto(this.usuarioAuth.id);
        }
      } finally {
        this.guardandoSeccionSubprograma = false;
      }
    },

    abrirModalCrearSeccion() {
      this.errorDocente = '';
      this.mostrarModalCrearSeccion = true;
    },

    cerrarModalCrearSeccion() {
      if (this.guardandoSeccionSubprograma) return;
      this.mostrarModalCrearSeccion = false;
    },

    async confirmarCrearSeccionModal() {
      if (this.guardandoSeccionSubprograma) return;
      await this.crearSeccionSubprograma();
      if (!this.errorDocente) {
        this.mostrarModalCrearSeccion = false;
      }
    },

    abrirModalReasignarSeccion(seccion) {
      if (!seccion) return;
      this.errorDocente = '';
      this.reasignacionDocenteSeccion[seccion.id] = seccion.docente_id;
      this.seccionModalReasignar = seccion;
    },

    cerrarModalReasignarSeccion() {
      if (this.actualizandoSeccionId) return;
      this.seccionModalReasignar = null;
    },

    async confirmarReasignarSeccionModal() {
      if (!this.seccionModalReasignar || this.actualizandoSeccionId) return;
      const seccionActual = this.seccionModalReasignar;
      await this.reasignarDocenteSeccion(seccionActual);
      if (!this.errorDocente) {
        this.seccionModalReasignar = null;
      }
    },

    obtenerInicialesDocente(docenteId) {
      const doc = (this.todosDocentes || []).find(d => d.id === docenteId);
      if (!doc) return 'D';
      const iniciales = `${(doc.nombre || '')[0] || ''}${(doc.apellido || '')[0] || ''}`.trim();
      return iniciales || 'D';
    },

    obtenerPeriodoCodigoPorId(periodoId) {
      const per = (this.periodosAcademicos || []).find(p => Number(p.id) === Number(periodoId));
      return per?.codigo || (this.periodoSubprogramaActual ? this.periodoSubprogramaActual.codigo : '');
    },

    async reasignarDocenteSeccion(seccion) {
      this.errorDocente = '';
      this.mensajeDocenteOk = '';

      const nuevoDocenteId = this.reasignacionDocenteSeccion[seccion.id];
      if (!nuevoDocenteId || nuevoDocenteId === seccion.docente_id) {
        this.errorDocente = 'Selecciona un docente diferente para reasignar la sección.';
        return;
      }

      const docenteAnterior = seccion.docente_id;
      this.actualizandoSeccionId = seccion.id;
      try {
        const { error } = await window.sbClient
          .from('secciones')
          .update({ docente_id: nuevoDocenteId })
          .eq('id', seccion.id);

        if (error) {
          console.error('Error reasignando docente de sección:', error);
          this.errorDocente = `No se pudo reasignar la sección: ${error.message}`;
          return;
        }

        seccion.docente_id = nuevoDocenteId;
        this.mensajeDocenteOk = `Sección "${seccion.codigo_seccion}" reasignada a ${this.obtenerNombreDocentePorId(nuevoDocenteId)}.`;
        await this.cargarDatosGobernanza();

        if (this.usuarioAuth?.id === nuevoDocenteId || this.usuarioAuth?.id === docenteAnterior) {
          await this.cargarPerfilYContexto(this.usuarioAuth.id);
        }
      } finally {
        this.actualizandoSeccionId = null;
      }
    }
  }
};