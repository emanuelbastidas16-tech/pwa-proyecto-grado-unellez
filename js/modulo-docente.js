window.ModuloDocente = {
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
    }
  }
};