const { createApp } = Vue;

const sb = window.sbClient;
const MIN_PROPUESTAS_OBLIGATORIAS = 3;

function crearBorradoresIniciales(cantidad = MIN_PROPUESTAS_OBLIGATORIAS) {
  return Array.from({ length: Math.max(1, cantidad) }, () => ({
    titulo: '',
    descripcion: ''
  }));
}

function isoToDatetimeLocal(fechaIso) {
  if (!fechaIso) return '';
  const d = new Date(fechaIso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function ordenarPropuestasCronologicamente(lista = []) {
  return [...lista].sort((a, b) => {
    const tiempoA = a?.creado_en ? new Date(a.creado_en).getTime() : 0;
    const tiempoB = b?.creado_en ? new Date(b.creado_en).getTime() : 0;
    if (!Number.isNaN(tiempoA) && !Number.isNaN(tiempoB) && tiempoA !== tiempoB) {
      return tiempoA - tiempoB;
    }
    return (Number(a?.id) || 0) - (Number(b?.id) || 0);
  });
}

function generarTokenSeccion() {
  if (window.crypto && typeof window.crypto.randomUUID === 'function') {
    return window.crypto.randomUUID().replace(/-/g, '').slice(0, 16);
  }
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

createApp({
  data() {
    return {
      enLinea: navigator.onLine,
      cargandoSesion: true,
      cargandoPerfil: false,
      cargandoAuth: false,
      validandoToken: false,
      modoAcceso: 'login', // 'login' | 'registro_docente' | 'registro_estudiante'
      seccionInvitacion: null, // { id, codigo_seccion }
      usuarioAuth: null,
      tipoUsuario: null, // 'docente' | 'estudiante' | null
      perfilDocente: null,
      perfilEstudiante: null,
      rolesDocente: [],
      seccionesDocente: [],
      fechasLimiteEdicion: {},
      editandoFechaSeccionId: null,
      guardandoFechaSeccionId: null,
      errorAuth: '',
      errorPerfil: '',
      formLogin: {
        correo: '',
        password: ''
      },
      nuevoTituloDocente: '',
      formRegistroDocente: {
        nombre: '',
        apellido: '',
        cedula: '',
        titulos_academicos: [],
        correo: '',
        password: ''
      },
      formRegistroEstudiante: {
        nombre: '',
        apellido: '',
        cedula: '',
        correo: '',
        password: ''
      },
      propuestasEstudiante: [],
      cargandoPropuestas: false,
      guardandoPropuesta: false,
      avanzandoDefensa: false,
      errorPropuesta: '',
      mensajePropuestaOk: '',
      borradoresPropuestas: crearBorradoresIniciales(),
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
      estudianteHistorialSeleccionadoId: null,
      // Gobernanza: Superusuario, Jefe de Programa y Jefe de Subprograma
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
      cargoExtraSeleccionado: {},
      errorDocente: '',
      mensajeDocenteOk: ''
    };
  },
  computed: {
    nombreUsuario() {
      if (this.tipoUsuario === 'docente' && this.perfilDocente) {
        return `${this.perfilDocente.nombre || ''} ${this.perfilDocente.apellido || ''}`.trim() || this.usuarioAuth?.email;
      }
      if (this.tipoUsuario === 'estudiante' && this.perfilEstudiante) {
        return `${this.perfilEstudiante.nombre || ''} ${this.perfilEstudiante.apellido || ''}`.trim() || this.usuarioAuth?.email;
      }
      return this.usuarioAuth?.email || 'Usuario';
    },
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
    },
    fechaLimiteEfectivaSeccion() {
      const sec = this.perfilEstudiante?.secciones;
      if (!sec) return null;
      return sec.fecha_prorroga || sec.fecha_limite || null;
    },
    entregaSeriaADestiempo() {
      if (!this.fechaLimiteEfectivaSeccion) return false;
      const limite = new Date(this.fechaLimiteEfectivaSeccion);
      if (Number.isNaN(limite.getTime())) return false;
      return new Date() > limite;
    },
    propuestasNoRechazadasEstudiante() {
      return this.propuestasEstudiante.filter(p => p.estatus !== 'rechazado');
    },
    propuestasAprobadasComisionEstudiante() {
      return this.propuestasEstudiante.filter(
        p =>
          (p.estatus === 'aprobado' || p.estatus === 'aprobado_con_modificacion') &&
          p.etapa_actual !== 'defensa_presencial'
      );
    },
    propuestasEnDefensaEstudiante() {
      return this.propuestasEstudiante.filter(
        p => p.etapa_actual === 'defensa_presencial'
      );
    },
    yaEstaEnDefensaPresencial() {
      return this.propuestasEnDefensaEstudiante.length > 0;
    },
    puedeElegirDefensaPresencial() {
      if (this.yaEstaEnDefensaPresencial) return false;
      const tienePendientesRevision = this.propuestasEstudiante.some(
        p => p.estatus === 'pendiente'
      );
      if (tienePendientesRevision) return false;
      return this.propuestasAprobadasComisionEstudiante.length > 0;
    },
    tienePropuestasRechazadasEstudiante() {
      return this.propuestasEstudiante.some(p => p.estatus === 'rechazado');
    },
    cupoReemplazoPropuestas() {
      if (!this.propuestasEstudiante.length) return MIN_PROPUESTAS_OBLIGATORIAS;
      const faltantesParaTres = MIN_PROPUESTAS_OBLIGATORIAS - this.propuestasNoRechazadasEstudiante.length;
      return Math.max(1, faltantesParaTres);
    },
    numeroInicialNuevaPropuesta() {
      return this.propuestasEstudiante.length + 1;
    },
    siguienteRondaEstudiante() {
      if (!this.propuestasEstudiante.length) return 1;
      return Math.max(...this.propuestasEstudiante.map(p => Number(p.ronda) || 1)) + 1;
    },
    puedeEnviarNuevaPropuesta() {
      if (this.cargandoPropuestas) return true;
      if (this.yaEstaEnDefensaPresencial) return false;
      if (!this.propuestasEstudiante.length) return true;

      return this.propuestasNoRechazadasEstudiante.length < MIN_PROPUESTAS_OBLIGATORIAS;
    },
    motivoBloqueoNuevaPropuesta() {
      if (this.yaEstaEnDefensaPresencial) {
        return 'Ya confirmaste tu pase a Defensa Presencial con tus propuestas aprobadas.';
      }
      if (this.propuestasNoRechazadasEstudiante.length >= MIN_PROPUESTAS_OBLIGATORIAS) {
        return 'Ya tienes tus 3 propuestas activas o aprobadas. Si alguna es rechazada por el docente o por la comisión, se habilitará el formulario para reemplazarla.';
      }
      return '';
    }
  },
  mounted() {
    window.addEventListener('online', this.actualizarEstadoConexion);
    window.addEventListener('offline', this.actualizarEstadoConexion);

    this.inicializarAuth();
  },
  beforeUnmount() {
    window.removeEventListener('online', this.actualizarEstadoConexion);
    window.removeEventListener('offline', this.actualizarEstadoConexion);
  },
  methods: {
    actualizarEstadoConexion() {
      this.enLinea = navigator.onLine;
    },
    cambiarModoAcceso(modo) {
      this.modoAcceso = modo;
      this.errorAuth = '';
    },
    textoCargo(cargo) {
      const mapa = {
        jefe_programa: 'Jefe de Programa',
        jefe_subprograma: 'Jefe de Subprograma',
        docente_proyecto_grado: 'Docente de Proyecto de Grado',
        comision_jurado: 'Miembro de Comisión / Jurado',
        docente_trabajo_grado: 'Docente de Trabajo de Grado'
      };
      return mapa[cargo] || cargo;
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
          sb.from('periodos_academicos').select('*').order('id', { ascending: false }),
          sb.from('docentes').select('*').order('apellido', { ascending: true }),
          sb.from('asignaciones_roles').select('*').order('id', { ascending: true }),
          sb.from('secciones').select('*').order('id', { ascending: true })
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
        const { data, error } = await sb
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
        this.mensajeDocenteOk = `Período académico "${codigo}" creado correctamente.`;
        await this.cargarDatosGobernanza();
        if (data?.id) {
          this.periodoSubprogramaId = data.id;
        }
      } finally {
        this.creandoPeriodo = false;
      }
    },
    async alternarEstadoPeriodo(periodo) {
      this.errorDocente = '';
      this.mensajeDocenteOk = '';

      this.actualizandoPeriodoId = periodo.id;
      try {
        const nuevoEstado = !periodo.activo;
        const { error } = await sb
          .from('periodos_academicos')
          .update({ activo: nuevoEstado })
          .eq('id', periodo.id);

        if (error) {
          console.error('Error actualizando estado del período:', error);
          this.errorDocente = `No se pudo actualizar el período: ${error.message}`;
          return;
        }

        periodo.activo = nuevoEstado;
        this.mensajeDocenteOk = `Período "${periodo.codigo}" marcado como ${nuevoEstado ? 'Activo' : 'Inactivo'}.`;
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
        this.errorDocente = `${docente.nombre} ${docente.apellido} ya tiene el cargo "${this.textoCargo(cargo)}" en este período.`;
        return;
      }

      this.procesandoRolDocenteId = docente.id;
      try {
        const { error } = await sb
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

        this.mensajeDocenteOk = `Cargo "${this.textoCargo(cargo)}" asignado a ${docente.nombre} ${docente.apellido}.`;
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
        const { error } = await sb
          .from('asignaciones_roles')
          .delete()
          .eq('id', asignacion.id);

        if (error) {
          console.error('Error revocando rol:', error);
          this.errorDocente = `No se pudo quitar el cargo: ${error.message}`;
          return;
        }

        const nombreDoc = docente ? `${docente.nombre} ${docente.apellido}` : 'el docente';
        this.mensajeDocenteOk = `Se retiró el cargo "${this.textoCargo(asignacion.cargo)}" a ${nombreDoc}.`;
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
          token_acceso: generarTokenSeccion(),
          fecha_limite: fechaLimiteIso
        };

        const { error } = await sb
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
        const { error } = await sb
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
    },
    construirEnlaceSeccion(token) {
      const urlBase = `${window.location.origin}${window.location.pathname}`;
      return `${urlBase}?token=${encodeURIComponent(token)}`;
    },
    construirUrlApiWhatsapp(seccion) {
      const enlace = this.construirEnlaceSeccion(seccion.token_acceso);
      const mensaje =
        `Hola, este es el enlace oficial de inscripción para la sección ${seccion.codigo_seccion} ` +
        `en el Sistema de Propuestas de Grado - UNELLEZ:\n${enlace}`;
      return `https://api.whatsapp.com/send?text=${encodeURIComponent(mensaje)}`;
    },
    enviarEnlacePorWhatsapp(seccion) {
      if (!seccion?.token_acceso) return;
      const urlWhatsapp = this.construirUrlApiWhatsapp(seccion);
      window.open(urlWhatsapp, '_blank', 'noopener,noreferrer');
    },
    alternarEdicionFechaSeccion(seccion) {
      if (this.editandoFechaSeccionId === seccion.id) {
        this.editandoFechaSeccionId = null;
      } else {
        this.fechasLimiteEdicion[seccion.id] = isoToDatetimeLocal(seccion.fecha_limite);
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
        const { error } = await sb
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
    construirMapaNumeracionPorEstudiante(todasPropuestas = []) {
      const agrupadas = new Map();
      for (const prop of todasPropuestas) {
        if (!agrupadas.has(prop.estudiante_id)) {
          agrupadas.set(prop.estudiante_id, []);
        }
        agrupadas.get(prop.estudiante_id).push(prop);
      }

      const mapaNumero = new Map();
      for (const [estudianteId, lista] of agrupadas.entries()) {
        const ordenadas = ordenarPropuestasCronologicamente(lista);
        ordenadas.forEach((p, idx) => {
          mapaNumero.set(p.id, idx + 1);
        });
        agrupadas.set(estudianteId, ordenadas.map((p, idx) => ({
          ...p,
          numero_propuesta: idx + 1
        })));
      }

      return { mapaNumero, agrupadas };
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

        const { data: estudiantesSec, error: errEst } = await sb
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

        const { data: todasPropuestas, error: errProp } = await sb
          .from('propuestas')
          .select('*')
          .in('estudiante_id', idsEstudiantes)
          .order('id', { ascending: true });

        if (errProp) {
          console.error('Error consultando propuestas para historial:', errProp);
          this.errorDocente = 'No se pudo cargar el historial de propuestas.';
          return;
        }

        const { agrupadas: propuestasPorEstudiante } = this.construirMapaNumeracionPorEstudiante(todasPropuestas || []);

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
    limpiarParametroTokenUrl() {
      const urlLimpia = `${window.location.origin}${window.location.pathname}`;
      window.history.replaceState({}, document.title, urlLimpia);
    },
    salirInvitacionEstudiante() {
      this.seccionInvitacion = null;
      this.errorAuth = '';
      this.modoAcceso = 'login';
      this.limpiarParametroTokenUrl();
    },
    agregarBloquePropuesta() {
      this.borradoresPropuestas.push({ titulo: '', descripcion: '' });
    },
    eliminarBloquePropuesta(indice) {
      if (indice < this.cupoReemplazoPropuestas) return;
      this.borradoresPropuestas.splice(indice, 1);
    },
    prepararBorradoresEstudiante() {
      if (!this.puedeEnviarNuevaPropuesta) return;
      if (this.propuestasEstudiante.length === 0) {
        this.borradoresPropuestas = crearBorradoresIniciales(MIN_PROPUESTAS_OBLIGATORIAS);
      } else {
        this.borradoresPropuestas = crearBorradoresIniciales(this.cupoReemplazoPropuestas);
      }
    },
    formatearFecha(fechaIso) {
      if (!fechaIso) return '';
      const d = new Date(fechaIso);
      if (Number.isNaN(d.getTime())) return fechaIso;
      return d.toLocaleString('es-VE', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
      });
    },
    textoEstatus(estatus) {
      const mapa = {
        pendiente: 'Pendiente de revisión',
        aprobado: 'Aprobada',
        aprobado_con_modificacion: 'Aprobada con modificación',
        rechazado: 'Rechazada'
      };
      return mapa[estatus] || estatus || 'Pendiente';
    },
    claseBadgeEstatus(estatus) {
      if (estatus === 'aprobado') return 'badge-aprobado';
      if (estatus === 'aprobado_con_modificacion') return 'badge-modificacion';
      if (estatus === 'rechazado') return 'badge-rechazado';
      return 'badge-pendiente';
    },
    textoEtapa(etapa) {
      const mapa = {
        primer_filtro: 'Primer filtro (Docente de sección)',
        segundo_filtro: 'Segundo filtro (Comisión / Jurado)',
        defensa_presencial: 'Defensa presencial',
        finalizado: 'Evaluación de comisión finalizada'
      };
      return mapa[etapa] || etapa || 'Primer filtro';
    },
    async verificarTokenInvitacionUrl() {
      const params = new URLSearchParams(window.location.search);
      const token = (params.get('token') || '').trim();
      if (!token) return;

      this.modoAcceso = 'registro_estudiante';
      this.validandoToken = true;
      this.errorAuth = '';
      this.seccionInvitacion = null;

      try {
        const { data, error } = await sb.rpc('obtener_seccion_por_token', {
          p_token: token
        });

        if (error) {
          console.error('Error validando token de sección:', error);
          this.errorAuth = 'No se pudo verificar el enlace de invitación de sección.';
          return;
        }

        const seccion = Array.isArray(data) ? data[0] : data;
        if (!seccion || !seccion.id) {
          this.errorAuth = 'El enlace de invitación de sección no es válido o no existe.';
          return;
        }

        this.seccionInvitacion = seccion;
      } catch (err) {
        console.error('Error inesperado validando token:', err);
        this.errorAuth = 'Ocurrió un error al validar el enlace de sección.';
      } finally {
        this.validandoToken = false;
      }
    },
    agregarTituloDocente() {
      const titulo = (this.nuevoTituloDocente || '').trim();
      if (!titulo) return;
      if (!this.formRegistroDocente.titulos_academicos.includes(titulo)) {
        this.formRegistroDocente.titulos_academicos.push(titulo);
      }
      this.nuevoTituloDocente = '';
    },
    eliminarTituloDocente(indice) {
      this.formRegistroDocente.titulos_academicos.splice(indice, 1);
    },
    async inicializarAuth() {
      if (!sb) {
        this.errorAuth = 'No se inicializó el cliente de Supabase. Revisa js/supabase.js.';
        this.cargandoSesion = false;
        return;
      }

      const { data, error } = await sb.auth.getSession();
      if (error) {
        console.error('Error obteniendo sesión inicial:', error);
      }

      const sesionActual = data?.session || null;
      this.usuarioAuth = sesionActual?.user || null;

      if (this.usuarioAuth) {
        this.cargandoPerfil = true;
        await this.cargarPerfilYContexto(this.usuarioAuth.id);
      } else {
        this.limpiarContexto();
        await this.verificarTokenInvitacionUrl();
      }

      this.cargandoSesion = false;

      sb.auth.onAuthStateChange(async (event, session) => {
        const nuevoUsuario = session?.user || null;

        if (!nuevoUsuario) {
          this.usuarioAuth = null;
          this.limpiarContexto();
          return;
        }

        const mismoUsuarioYaCargado =
          this.usuarioAuth?.id === nuevoUsuario.id &&
          this.tipoUsuario !== null;

        this.usuarioAuth = nuevoUsuario;

        if (mismoUsuarioYaCargado && (event === 'TOKEN_REFRESHED' || event === 'INITIAL_SESSION' || event === 'SIGNED_IN')) {
          return;
        }

        if (!mismoUsuarioYaCargado) {
          this.cargandoPerfil = true;
          await this.cargarPerfilYContexto(nuevoUsuario.id);
        }
      });
    },
    limpiarContexto() {
      this.cargandoPerfil = false;
      this.tipoUsuario = null;
      this.perfilDocente = null;
      this.perfilEstudiante = null;
      this.rolesDocente = [];
      this.seccionesDocente = [];
      this.fechasLimiteEdicion = {};
      this.editandoFechaSeccionId = null;
      this.guardandoFechaSeccionId = null;
      this.errorPerfil = '';
      this.propuestasEstudiante = [];
      this.avanzandoDefensa = false;
      this.errorPropuesta = '';
      this.mensajePropuestaOk = '';
      this.borradoresPropuestas = crearBorradoresIniciales();
      this.propuestasPrimerFiltro = [];
      this.seccionSeleccionadaId = null;
      this.estudianteSeleccionadoId = null;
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
      this.errorDocente = '';
      this.mensajeDocenteOk = '';
    },
    async iniciarSesion() {
      this.errorAuth = '';
      this.cargandoAuth = true;

      try {
        const { data, error } = await sb.auth.signInWithPassword({
          email: this.formLogin.correo,
          password: this.formLogin.password
        });

        if (error) {
          this.errorAuth = 'Correo o contraseña incorrectos.';
          return;
        }

        this.usuarioAuth = data.user;
        this.formLogin.password = '';
        this.cargandoPerfil = true;
        await this.cargarPerfilYContexto(this.usuarioAuth.id);
      } catch (err) {
        console.error('Error inesperado en login:', err);
        this.errorAuth = 'Ocurrió un error inesperado al iniciar sesión.';
      } finally {
        this.cargandoAuth = false;
      }
    },
    async registrarDocente() {
      this.errorAuth = '';
      this.cargandoAuth = true;

      try {
        this.agregarTituloDocente();

        if (this.formRegistroDocente.titulos_academicos.length === 0) {
          this.errorAuth = 'Debes ingresar al menos un título académico para registrarte.';
          return;
        }

        const { data: authData, error: signUpError } = await sb.auth.signUp({
          email: this.formRegistroDocente.correo,
          password: this.formRegistroDocente.password
        });

        if (signUpError) {
          this.errorAuth = `No se pudo crear la cuenta: ${signUpError.message}`;
          return;
        }

        const nuevoUsuario = authData?.user;
        const sesionActiva = authData?.session;

        if (!nuevoUsuario || !sesionActiva) {
          this.errorAuth =
            'Cuenta creada, pero no se inició sesión automáticamente. Revisa la configuración de correo en Supabase Auth.';
          return;
        }

        const { error: insertError } = await sb
          .from('docentes')
          .insert([{
            id: nuevoUsuario.id,
            cedula: this.formRegistroDocente.cedula,
            nombre: this.formRegistroDocente.nombre,
            apellido: this.formRegistroDocente.apellido,
            titulos_academicos: this.formRegistroDocente.titulos_academicos,
            correo: this.formRegistroDocente.correo,
            es_superusuario: false
          }]);

        if (insertError) {
          console.error('Error guardando perfil docente:', insertError);
          this.errorAuth = `Error al guardar perfil de docente: ${insertError.message}`;
          return;
        }

        this.nuevoTituloDocente = '';
        this.formRegistroDocente = {
          nombre: '',
          apellido: '',
          cedula: '',
          titulos_academicos: [],
          correo: '',
          password: ''
        };
        this.modoAcceso = 'login';
        this.usuarioAuth = nuevoUsuario;
        this.cargandoPerfil = true;
        await this.cargarPerfilYContexto(nuevoUsuario.id);
      } catch (err) {
        console.error('Error inesperado en registro docente:', err);
        this.errorAuth = 'Ocurrió un error inesperado durante el registro.';
      } finally {
        this.cargandoAuth = false;
      }
    },
    async registrarEstudiante() {
      this.errorAuth = '';

      if (!this.seccionInvitacion?.id) {
        this.errorAuth = 'No se detectó una sección válida para el registro.';
        return;
      }

      this.cargandoAuth = true;

      try {
        const { data: authData, error: signUpError } = await sb.auth.signUp({
          email: this.formRegistroEstudiante.correo,
          password: this.formRegistroEstudiante.password
        });

        if (signUpError) {
          this.errorAuth = `No se pudo crear la cuenta: ${signUpError.message}`;
          return;
        }

        const nuevoUsuario = authData?.user;
        const sesionActiva = authData?.session;

        if (!nuevoUsuario || !sesionActiva) {
          this.errorAuth =
            'Cuenta creada, pero no se inició sesión automáticamente. Revisa la configuración de correo en Supabase Auth.';
          return;
        }

        const { error: insertError } = await sb
          .from('estudiantes')
          .insert([{
            id: nuevoUsuario.id,
            nombre: this.formRegistroEstudiante.nombre,
            apellido: this.formRegistroEstudiante.apellido,
            cedula: this.formRegistroEstudiante.cedula,
            correo: this.formRegistroEstudiante.correo,
            seccion_id: this.seccionInvitacion.id
          }]);

        if (insertError) {
          console.error('Error guardando perfil estudiante:', insertError);
          this.errorAuth = `Error al guardar perfil de estudiante: ${insertError.message}`;
          return;
        }

        this.formRegistroEstudiante = {
          nombre: '',
          apellido: '',
          cedula: '',
          correo: '',
          password: ''
        };
        this.seccionInvitacion = null;
        this.modoAcceso = 'login';
        this.limpiarParametroTokenUrl();
        this.usuarioAuth = nuevoUsuario;
        this.cargandoPerfil = true;
        await this.cargarPerfilYContexto(nuevoUsuario.id);
      } catch (err) {
        console.error('Error inesperado en registro estudiante:', err);
        this.errorAuth = 'Ocurrió un error inesperado durante el registro del estudiante.';
      } finally {
        this.cargandoAuth = false;
      }
    },
    async cargarPerfilYContexto(userId) {
      this.errorPerfil = '';
      this.cargandoPerfil = true;

      try {
        const { data: docente, error: errDocente } = await sb
          .from('docentes')
          .select('*')
          .eq('id', userId)
          .maybeSingle();

        if (errDocente) {
          console.error('Error consultando docentes:', errDocente);
          this.errorPerfil = 'Error al consultar el perfil de docente.';
          return;
        }

        if (docente) {
          this.tipoUsuario = 'docente';
          this.perfilDocente = docente;
          this.perfilEstudiante = null;

          const { data: roles, error: errRoles } = await sb
            .from('asignaciones_roles')
            .select('*')
            .eq('docente_id', userId);

          if (errRoles) {
            console.error('Error consultando asignaciones_roles:', errRoles);
          } else {
            this.rolesDocente = roles || [];
          }

          const { data: secciones, error: errSecciones } = await sb
            .from('secciones')
            .select('*')
            .eq('docente_id', userId)
            .order('id', { ascending: true });

          if (errSecciones) {
            console.error('Error consultando secciones:', errSecciones);
          } else {
            this.seccionesDocente = secciones || [];
            const mapaFechas = {};
            this.seccionesDocente.forEach(s => {
              mapaFechas[s.id] = isoToDatetimeLocal(s.fecha_limite);
            });
            this.fechasLimiteEdicion = mapaFechas;
          }

          if (this.esSuperusuario || this.esJefePrograma || this.esJefeSubprograma) {
            await this.cargarDatosGobernanza();
          }

          if (this.esDocenteDeSeccion) {
            await this.cargarPropuestasPrimerFiltroDocente();
          }

          if (this.esDocenteComision) {
            await this.cargarPropuestasComision();
          }

          return;
        }

        const { data: estudiante, error: errEstudiante } = await sb
          .from('estudiantes')
          .select('*, secciones(id, codigo_seccion, periodo_id, fecha_limite, fecha_prorroga)')
          .eq('id', userId)
          .maybeSingle();

        if (errEstudiante) {
          console.error('Error consultando estudiantes:', errEstudiante);
          this.errorPerfil = 'Error al consultar el perfil de estudiante.';
          return;
        }

        if (estudiante) {
          this.tipoUsuario = 'estudiante';
          this.perfilEstudiante = estudiante;
          this.perfilDocente = null;
          await this.cargarPropuestasEstudiante(userId);
          return;
        }

        this.tipoUsuario = null;
      } finally {
        this.cargandoPerfil = false;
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

        const { data: estudiantesSec, error: errEst } = await sb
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

        const { data: todasPropuestasEst, error: errProp } = await sb
          .from('propuestas')
          .select('*')
          .in('estudiante_id', idsEstudiantes)
          .order('id', { ascending: true });

        if (errProp) {
          console.error('Error consultando propuestas en primer filtro:', errProp);
          this.errorDocente = 'No se pudieron cargar las propuestas en primer filtro.';
          return;
        }

        const { mapaNumero } = this.construirMapaNumeracionPorEstudiante(todasPropuestasEst || []);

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

        const { error } = await sb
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
        const { data: propuestas, error: errProp } = await sb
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
          const { data: todasDelEstudiante, error: errTodas } = await sb
            .from('propuestas')
            .select('id, estudiante_id, creado_en')
            .in('estudiante_id', idsEstudiantes)
            .order('id', { ascending: true });

          if (!errTodas && todasDelEstudiante) {
            mapaNumero = this.construirMapaNumeracionPorEstudiante(todasDelEstudiante).mapaNumero;
          }
        }

        let estudiantesData = [];
        if (idsEstudiantes.length > 0) {
          const { data: estRows, error: errEst } = await sb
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
          const { data: seccionesData, error: errSec } = await sb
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

        const { error } = await sb
          .from('propuestas')
          .update(payload)
          .eq('id', propuesta.id);

        if (error) {
          console.error('Error evaluando propuesta en comisión:', error);
          this.errorDocente = `No se pudo guardar el dictamen de comisión: ${error.message}`;
          return;
        }

        this.observacionesComision[propuesta.id] = '';
        this.mensajeDocenteOk = `Dictamen registrado (${this.textoEstatus(estatusFinal)}) para la propuesta "${propuesta.titulo}".`;

        await this.cargarPropuestasComision();
        if (this.mostrarHistorialDocente) {
          await this.cargarHistorialTodosEstudiantesDocente();
        }
      } finally {
        this.evaluandoComisionId = null;
      }
    },
    async cargarPropuestasEstudiante(estudianteId) {
      this.cargandoPropuestas = true;
      const { data, error } = await sb
        .from('propuestas')
        .select('*')
        .eq('estudiante_id', estudianteId)
        .order('id', { ascending: true });

      if (error) {
        console.error('Error cargando propuestas del estudiante:', error);
      } else {
        const ordenadas = ordenarPropuestasCronologicamente(data || []);
        this.propuestasEstudiante = ordenadas.map((p, idx) => ({
          ...p,
          numero_propuesta: idx + 1
        }));
        this.prepararBorradoresEstudiante();
      }
      this.cargandoPropuestas = false;
    },
    async crearPropuestasEstudiante() {
      this.errorPropuesta = '';
      this.mensajePropuestaOk = '';

      if (!this.usuarioAuth?.id) return;
      if (!this.puedeEnviarNuevaPropuesta) {
        this.errorPropuesta = this.motivoBloqueoNuevaPropuesta;
        return;
      }

      const requeridasObligatorias = this.propuestasEstudiante.length === 0
        ? MIN_PROPUESTAS_OBLIGATORIAS
        : this.cupoReemplazoPropuestas;

      for (let i = 0; i < requeridasObligatorias; i++) {
        const tituloOblig = (this.borradoresPropuestas[i]?.titulo || '').trim();
        const descOblig = (this.borradoresPropuestas[i]?.descripcion || '').trim();
        const numeroProp = this.numeroInicialNuevaPropuesta + i;
        if (!tituloOblig || !descOblig) {
          this.errorPropuesta = `Debes completar obligatoriamente el título y la descripción de la Propuesta ${numeroProp}.`;
          return;
        }
      }

      const propuestasCompletas = [];
      for (let i = 0; i < this.borradoresPropuestas.length; i++) {
        const titulo = (this.borradoresPropuestas[i].titulo || '').trim();
        const descripcion = (this.borradoresPropuestas[i].descripcion || '').trim();
        const numeroProp = this.numeroInicialNuevaPropuesta + i;

        if (!titulo || !descripcion) {
          this.errorPropuesta = `En la Propuesta ${numeroProp} debes completar tanto el título como la descripción.`;
          return;
        }

        propuestasCompletas.push({
          estudiante_id: this.usuarioAuth.id,
          titulo,
          descripcion,
          ronda: this.siguienteRondaEstudiante,
          etapa_actual: 'primer_filtro',
          estatus: 'pendiente',
          a_destiempo: this.entregaSeriaADestiempo
        });
      }

      this.guardandoPropuesta = true;
      try {
        const { error } = await sb
          .from('propuestas')
          .insert(propuestasCompletas);

        if (error) {
          console.error('Error al guardar propuestas:', error);
          this.errorPropuesta = `No se pudieron guardar las propuestas: ${error.message}`;
          return;
        }

        this.mensajePropuestaOk = `${propuestasCompletas.length} ${propuestasCompletas.length === 1 ? 'propuesta registrada' : 'propuestas registradas'} correctamente.`;
        await this.cargarPropuestasEstudiante(this.usuarioAuth.id);
      } finally {
        this.guardandoPropuesta = false;
      }
    },
    async avanzarADefensaPresencial() {
      this.errorPropuesta = '';
      this.mensajePropuestaOk = '';

      if (!this.usuarioAuth?.id) return;
      if (!this.puedeElegirDefensaPresencial) {
        this.errorPropuesta = 'Debes tener al menos una propuesta aprobada por la comisión para pasar a defensa presencial.';
        return;
      }

      const idsAprobadas = this.propuestasAprobadasComisionEstudiante.map(p => p.id);
      this.avanzandoDefensa = true;

      try {
        const { error } = await sb
          .from('propuestas')
          .update({
            etapa_actual: 'defensa_presencial',
            fase_votacion: 'defensa_presencial',
            estatus: 'pendiente',
            actualizado_en: new Date().toISOString()
          })
          .in('id', idsAprobadas);

        if (error) {
          console.error('Error avanzando propuestas a defensa presencial:', error);
          this.errorPropuesta = `No se pudo confirmar el pase a defensa presencial: ${error.message}`;
          return;
        }

        this.mensajePropuestaOk =
          `¡Listo! ${idsAprobadas.length === 1 ? 'Tu propuesta aprobada pasó' : 'Tus propuestas aprobadas pasaron'} a la fase de Defensa Presencial.`;
        await this.cargarPropuestasEstudiante(this.usuarioAuth.id);
      } finally {
        this.avanzandoDefensa = false;
      }
    },
    async cerrarSesion() {
      if (!sb) return;
      const { error } = await sb.auth.signOut();
      if (error) {
        console.error('Error al cerrar sesión:', error);
      }
      this.usuarioAuth = null;
      this.limpiarContexto();
    }
  }
}).mount('#app');