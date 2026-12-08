window.ModuloGobernanza = {
  data() {
    return {
      periodosAcademicos: [],
      periodoSuperusuarioId: null,
      periodoSubprogramaId: null,
      nuevoCodigoPeriodo: '',
      creandoPeriodo: false,
      actualizandoPeriodoId: null,
      todosDocentes: [],
      todasAsignacionesRoles: [],
      seccionesSubprograma: [],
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
      cargoExtraSeleccionado: {}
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
    seccionesDelPeriodoSubprograma() {
      if (!this.periodoSubprogramaId) return this.seccionesSubprograma;
      return this.seccionesSubprograma.filter(
        s => Number(s.periodo_id) === Number(this.periodoSubprogramaId)
      );
    }
  },

  methods: {
    limpiarContextoGobernanza() {
      this.periodosAcademicos = [];
      this.periodoSuperusuarioId = null;
      this.periodoSubprogramaId = null;
      this.nuevoCodigoPeriodo = '';
      this.creandoPeriodo = false;
      this.actualizandoPeriodoId = null;
      this.todosDocentes = [];
      this.todasAsignacionesRoles = [];
      this.seccionesSubprograma = [];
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
      this.cargoExtraSeleccionado = {};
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

    async cargarDatosGobernanza() {
      this.cargandoGobernanza = true;
      this.errorDocente = '';

      try {
        const [resPeriodos, resDocentes, resRoles, resSecciones] = await Promise.all([
          window.sbClient.from('periodos_academicos').select('*').order('id', { ascending: false }),
          window.sbClient.from('docentes').select('*').order('apellido', { ascending: true }),
          window.sbClient.from('asignaciones_roles').select('*').order('id', { ascending: true }),
          window.sbClient.from('secciones').select('*').order('id', { ascending: true })
        ]);

        if (resPeriodos.error) {
          console.error('Error cargando períodos:', resPeriodos.error);
          this.errorDocente = `No se pudieron cargar los períodos académicos: ${resPeriodos.error.message}`;
          return;
        }

        if (resDocentes.error) {
          console.error('Error cargando docentes:', resDocentes.error);
          this.errorDocente = `No se pudo cargar la lista de docentes: ${resDocentes.error.message}`;
          return;
        }

        if (resRoles.error) {
          console.error('Error cargando asignaciones_roles:', resRoles.error);
          this.errorDocente = `No se pudieron cargar las asignaciones de roles: ${resRoles.error.message}`;
          return;
        }

        if (resSecciones.error) {
          console.warn('No se pudieron cargar todas las secciones para gobernanza:', resSecciones.error);
        }

        this.periodosAcademicos = resPeriodos.data || [];
        this.todosDocentes = resDocentes.data || [];
        this.todasAsignacionesRoles = resRoles.data || [];
        this.seccionesSubprograma = resSecciones.data || [];

        const periodoActivo = this.periodosAcademicos.find(p => p.activo) || this.periodosAcademicos[0] || null;
        if (!this.periodoSuperusuarioId && periodoActivo) {
          this.periodoSuperusuarioId = periodoActivo.id;
        }
        if (!this.periodoSubprogramaId && periodoActivo) {
          this.periodoSubprogramaId = periodoActivo.id;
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
        // Desactivar cualquier otro período antes de crear uno nuevo activo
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
        this.mensajeDocenteOk = `Período académico "${codigo}" creado y establecido como el único período activo.`;
        await this.cargarDatosGobernanza();
        if (data?.id) {
          this.periodoSubprogramaId = data.id;
          this.periodoSuperusuarioId = data.id;
        }
        if (this.usuarioAuth?.id && typeof this.cargarPerfilYContexto === 'function') {
          await this.cargarPerfilYContexto(this.usuarioAuth.id);
        }
      } finally {
        this.creandoPeriodo = false;
      }
    },

    async alternarEstadoPeriodo(periodo) {
      this.errorDocente = '';
      this.mensajeDocenteOk = '';

      if (!periodo?.id) return;

      // Si el período ya está activo, no permitimos desactivarlo directamente sin activar otro
      if (periodo.activo) {
        this.errorDocente = `El período "${periodo.codigo}" ya está activo. Solo puede haber un período activo a la vez; para cambiarlo, activa otro período.`;
        return;
      }

      this.actualizandoPeriodoId = periodo.id;
      try {
        // 1. Desactivar todos los demás períodos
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

        // 2. Activar únicamente el período seleccionado
        const { error: errActivar } = await window.sbClient
          .from('periodos_academicos')
          .update({ activo: true })
          .eq('id', periodo.id);

        if (errActivar) {
          console.error('Error activando el período seleccionado:', errActivar);
          this.errorDocente = `No se pudo activar el período "${periodo.codigo}": ${errActivar.message}`;
          return;
        }

        this.mensajeDocenteOk = `Período "${periodo.codigo}" activado. Los demás períodos quedaron inactivos.`;
        await this.cargarDatosGobernanza();
        this.periodoSubprogramaId = periodo.id;
        this.periodoSuperusuarioId = periodo.id;

        if (this.usuarioAuth?.id && typeof this.cargarPerfilYContexto === 'function') {
          await this.cargarPerfilYContexto(this.usuarioAuth.id);
        }
      } finally {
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