window.ModuloTrabajoGrado = {
  data() {
    return {
      cargandoTrabajoGrado: false,
      estudiantesTrabajoGrado: [],
      estudianteTrabajoGradoSeleccionadoId: null
    };
  },

  methods: {
    seleccionarEstudianteTrabajoGrado(estudianteId) {
      this.estudianteTrabajoGradoSeleccionadoId =
        this.estudianteTrabajoGradoSeleccionadoId === estudianteId ? null : estudianteId;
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
    }
  }
};