const { createApp } = Vue;

const sb = window.sbClient;
const utils = window.AppUtils || {};
const modGobernanza = window.ModuloGobernanza || {};
const modEstudiante = window.ModuloEstudiante || {};
const modDocente = window.ModuloDocente || {};
const modDocentePG = window.ModuloDocentePG || {};
const modComision = window.ModuloComision || {};
const modTrabajoGrado = window.ModuloTrabajoGrado || {};
const modDefensa = window.ModuloDefensa || {};

function fusionarObjetos(...objetos) {
  return objetos.reduce((acc, obj) => {
    if (!obj) return acc;
    return { ...acc, ...obj };
  }, {});
}

createApp({
  data() {
    return fusionarObjetos(
      {
        enLinea: navigator.onLine,
        cargandoSesion: true,
        cargandoPerfil: false,
        cargandoAuth: false,
        validandoToken: false,
        mostrarPerfilTopbar: false,
        modoAcceso: 'login', // 'login' | 'registro_docente' | 'registro_estudiante'
        mostrarPasswordLogin: false,
        seccionInvitacion: null, // { id, codigo_seccion }
        usuarioAuth: null,
        tipoUsuario: null, // 'docente' | 'estudiante' | null
        perfilDocente: null,
        perfilEstudiante: null,
        rolesDocente: [],
        periodoActivoId: null,
        periodoActivoNombre: '',
        errorAuth: '',
        errorPerfil: '',
        errorDocente: '',
        mensajeDocenteOk: '',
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
        }
      },
      typeof modGobernanza.data === 'function' ? modGobernanza.data() : {},
      typeof modEstudiante.data === 'function' ? modEstudiante.data() : {},
      typeof modDocente.data === 'function' ? modDocente.data() : {},
      typeof modDocentePG.data === 'function' ? modDocentePG.data() : {},
      typeof modComision.data === 'function' ? modComision.data() : {},
      typeof modTrabajoGrado.data === 'function' ? modTrabajoGrado.data() : {},
      typeof modDefensa.data === 'function' ? modDefensa.data() : {}
    );
  },

  computed: fusionarObjetos(
    {
      nombreUsuario() {
        if (this.tipoUsuario === 'docente' && this.perfilDocente) {
          return `${this.perfilDocente.nombre || ''} ${this.perfilDocente.apellido || ''}`.trim() || this.usuarioAuth?.email;
        }
        if (this.tipoUsuario === 'estudiante' && this.perfilEstudiante) {
          return `${this.perfilEstudiante.nombre || ''} ${this.perfilEstudiante.apellido || ''}`.trim() || this.usuarioAuth?.email;
        }
        return this.usuarioAuth?.email || 'Usuario';
      }
    },
    modGobernanza.computed,
    modEstudiante.computed,
    modDocente.computed,
    modDocentePG.computed,
    modComision.computed,
    modTrabajoGrado.computed,
    modDefensa.computed
  ),

  mounted() {
    window.addEventListener('online', this.actualizarEstadoConexion);
    window.addEventListener('offline', this.actualizarEstadoConexion);
    this.inicializarAuth();
  },

  beforeUnmount() {
    window.removeEventListener('online', this.actualizarEstadoConexion);
    window.removeEventListener('offline', this.actualizarEstadoConexion);
    if (typeof this.detenerSincronizacionDefensa === 'function') {
      this.detenerSincronizacionDefensa();
    }
  },

  methods: fusionarObjetos(
    {
      actualizarEstadoConexion() {
        this.enLinea = navigator.onLine;
      },

      desplazarHaciaSeccion(refName, offsetExtra = 14) {
        this.$nextTick(() => {
          requestAnimationFrame(() => {
            const rawRef = this.$refs?.[refName];
            const el = Array.isArray(rawRef) ? rawRef[0] : rawRef;
            if (!el || typeof el.getBoundingClientRect !== 'function') return;

            const header = document.querySelector('.app-header');
            const headerHeight = header ? header.getBoundingClientRect().height : 0;
            const top = el.getBoundingClientRect().top + window.scrollY - headerHeight - offsetExtra;

            window.scrollTo({
              top: Math.max(0, top),
              behavior: 'smooth'
            });
          });
        });
      },

      cambiarModoAcceso(modo) {
        this.modoAcceso = modo;
        this.errorAuth = '';
      },

      isoToDatetimeLocal(fechaIso) {
        if (!fechaIso) return '';
        const helper = window.AppUtils?.isoToDatetimeLocal || utils.isoToDatetimeLocal;
        if (typeof helper === 'function') {
          return helper(fechaIso);
        }
        const d = new Date(fechaIso);
        if (Number.isNaN(d.getTime())) return '';
        const pad = n => String(n).padStart(2, '0');
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
      },

      construirEnlaceSeccion(token) {
        if (!token) return '';
        const helper = window.AppUtils?.construirEnlaceSeccion || utils.construirEnlaceSeccion;
        if (typeof helper === 'function') {
          return helper(token);
        }
        const urlBase = `${window.location.origin}${window.location.pathname}`;
        return `${urlBase}?token=${encodeURIComponent(token)}`;
      },

      formatearFecha(fechaIso) {
        if (!fechaIso) return '';
        const helper = window.AppUtils?.formatearFecha || utils.formatearFecha;
        if (typeof helper === 'function') {
          return helper(fechaIso);
        }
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

      textoCargo(cargo) {
        const helper = window.AppUtils?.textoCargo || utils.textoCargo;
        if (typeof helper === 'function') {
          return helper(cargo);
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

      textoEstatus(estatus) {
        const helper = window.AppUtils?.textoEstatus || utils.textoEstatus;
        if (typeof helper === 'function') {
          return helper(estatus);
        }
        const mapa = {
          pendiente: 'Pendiente de revisión',
          aprobado: 'Aprobada',
          aprobado_con_modificacion: 'Aprobada con modificación',
          rechazado: 'Rechazada'
        };
        return mapa[estatus] || estatus || 'Pendiente';
      },

      claseBadgeEstatus(estatus) {
        const helper = window.AppUtils?.claseBadgeEstatus || utils.claseBadgeEstatus;
        if (typeof helper === 'function') {
          return helper(estatus);
        }
        if (estatus === 'aprobado') return 'badge-aprobado';
        if (estatus === 'aprobado_con_modificacion') return 'badge-modificacion';
        if (estatus === 'rechazado') return 'badge-rechazado';
        return 'badge-pendiente';
      },

      textoEtapa(etapa) {
        const helper = window.AppUtils?.textoEtapa || utils.textoEtapa;
        if (typeof helper === 'function') {
          return helper(etapa);
        }
        const mapa = {
          primer_filtro: 'Primer filtro (Docente de sección)',
          segundo_filtro: 'Segundo filtro (Comisión / Jurado)',
          defensa_presencial: 'Defensa presencial',
          finalizado: 'Evaluación de comisión finalizada'
        };
        return mapa[etapa] || etapa || 'Primer filtro';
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

      async obtenerPeriodoActivoId() {
        const tablas = ['periodos_academicos', 'periodos'];
        for (const tabla of tablas) {
          const { data, error } = await sb
            .from(tabla)
            .select('id, codigo, activo')
            .eq('activo', true)
            .order('id', { ascending: false })
            .limit(1);

          if (!error && Array.isArray(data) && data.length > 0) {
            const p = data[0];
            return {
              id: p.id,
              nombre: p.codigo || `Período ${p.id}`
            };
          }
        }

        if (Array.isArray(this.periodosAcademicos) && this.periodosAcademicos.length > 0) {
          const activo = this.periodosAcademicos.find(p => Boolean(p.activo));
          if (activo) {
            return {
              id: activo.id,
              nombre: activo.codigo || activo.nombre || `Período ${activo.id}`
            };
          }
        }

        return { id: null, nombre: '' };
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

          if (
            mismoUsuarioYaCargado &&
            (event === 'TOKEN_REFRESHED' || event === 'INITIAL_SESSION' || event === 'SIGNED_IN')
          ) {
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
        this.mostrarPerfilTopbar = false;
        this.tipoUsuario = null;
        this.perfilDocente = null;
        this.perfilEstudiante = null;
        this.rolesDocente = [];
        this.periodoActivoId = null;
        this.periodoActivoNombre = '';
        this.errorPerfil = '';
        this.errorDocente = '';
        this.mensajeDocenteOk = '';

        if (typeof this.limpiarContextoGobernanza === 'function') {
          this.limpiarContextoGobernanza();
        }
        if (typeof this.limpiarContextoEstudiante === 'function') {
          this.limpiarContextoEstudiante();
        }
        if (typeof this.limpiarContextoDocente === 'function') {
          this.limpiarContextoDocente();
        }
        if (typeof this.limpiarContextoDefensa === 'function') {
          this.limpiarContextoDefensa();
        }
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
          const periodoActivo = await this.obtenerPeriodoActivoId();
          this.periodoActivoId = periodoActivo.id;
          this.periodoActivoNombre = periodoActivo.nombre;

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
              this.rolesDocente = [];
            } else {
              const todosRoles = roles || [];
              if (this.periodoActivoId !== null && this.periodoActivoId !== undefined) {
                this.rolesDocente = todosRoles.filter(
                  r => Number(r.periodo_id) === Number(this.periodoActivoId)
                );
              } else {
                this.rolesDocente = todosRoles;
              }
            }

            const { data: secciones, error: errSecciones } = await sb
              .from('secciones')
              .select('*')
              .eq('docente_id', userId)
              .order('id', { ascending: true });

            if (errSecciones) {
              console.error('Error consultando secciones:', errSecciones);
              this.seccionesDocente = [];
            } else {
              const todasSecciones = secciones || [];
              if (this.periodoActivoId !== null && this.periodoActivoId !== undefined) {
                this.seccionesDocente = todasSecciones.filter(
                  s => Number(s.periodo_id) === Number(this.periodoActivoId)
                );
              } else {
                this.seccionesDocente = todasSecciones;
              }

              const mapaFechas = {};
              this.seccionesDocente.forEach(s => {
                mapaFechas[s.id] = this.isoToDatetimeLocal(s.fecha_limite);
              });
              this.fechasLimiteEdicion = mapaFechas;
            }

            if (
              (this.esSuperusuario || this.esJefePrograma || this.esJefeSubprograma) &&
              typeof this.cargarDatosGobernanza === 'function'
            ) {
              await this.cargarDatosGobernanza();
            }

            if (this.esDocenteDeSeccion && typeof this.cargarPropuestasPrimerFiltroDocente === 'function') {
              await this.cargarPropuestasPrimerFiltroDocente();
            }

            if (this.esDocenteComision) {
              if (typeof this.cargarPropuestasComision === 'function') {
                await this.cargarPropuestasComision();
              }
              if (typeof this.cargarEstadoDefensaPresencial === 'function') {
                await this.cargarEstadoDefensaPresencial(true);
              }
              if (typeof this.iniciarSincronizacionDefensa === 'function') {
                this.iniciarSincronizacionDefensa();
              }
            }
            if (this.esDocenteTrabajoGrado && typeof this.cargarPropuestasAprobadasTrabajoGrado === 'function') {
              await this.cargarPropuestasAprobadasTrabajoGrado();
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
            if (typeof this.cargarPropuestasEstudiante === 'function') {
              await this.cargarPropuestasEstudiante(userId);
            }
            return;
          }

          this.tipoUsuario = null;
        } finally {
          this.cargandoPerfil = false;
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
    },
    modGobernanza.methods,
    modEstudiante.methods,
    modDocente.methods,
    modDocentePG.methods,
    modComision.methods,
    modTrabajoGrado.methods,
    modDefensa.methods
  )
}).mount('#app');