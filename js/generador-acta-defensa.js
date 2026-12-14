window.GeneradorActaDefensa = {
  traducirEstatusALetra(estatus) {
    const est = String(estatus || '').trim().toLowerCase();
    if (est === 'aprobado') return 'A';
    if (est === 'aprobado_con_modificacion') return 'M';
    if (est === 'rechazado') return 'R';
    return '';
  },

  obtenerFechaHoyISO() {
    const hoy = new Date();
    const yyyy = hoy.getFullYear();
    const mm = String(hoy.getMonth() + 1).padStart(2, '0');
    const dd = String(hoy.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  },

  formatearFechaActa(fechaISO) {
    if (!fechaISO) return '';
    const partes = String(fechaISO).split('-');
    if (partes.length === 3) {
      return `${partes[2]}/${partes[1]}/${partes[0]}`;
    }
    return String(fechaISO);
  },

  descargarPDF(datosActa) {
    const jspdfLib = window.jspdf;
    if (!jspdfLib || typeof jspdfLib.jsPDF !== 'function') {
      throw new Error('La librería jsPDF no está cargada. Verifica tu conexión o las etiquetas CDN en index.html.');
    }

    const { jsPDF } = jspdfLib;
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'letter'
    });

    if (typeof doc.autoTable !== 'function') {
      throw new Error('El complemento jspdf-autotable no está cargado en index.html.');
    }

    const pageWidth = doc.internal.pageSize.getWidth();
    const marginX = 14;
    const contentWidth = pageWidth - marginX * 2;
    let y = 14;

    // 1. Membrete institucional UNELLEZ
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('UNELLEZ', pageWidth / 2, y, { align: 'center' });
    y += 4.5;

    doc.setFontSize(9.5);
    doc.text('UNIVERSIDAD NACIONAL EXPERIMENTAL', pageWidth / 2, y, { align: 'center' });
    y += 4.2;
    doc.text('DE LOS LLANOS OCCIDENTALES', pageWidth / 2, y, { align: 'center' });
    y += 4.2;
    doc.text('"EZEQUIEL ZAMORA"', pageWidth / 2, y, { align: 'center' });
    y += 4.2;
    doc.text('VICERRECTORADO DE PLANIFICACIÓN Y DESARROLLO SOCIAL', pageWidth / 2, y, { align: 'center' });
    y += 4.2;
    doc.text('PROGRAMA CIENCIAS BÁSICAS Y APLICADAS', pageWidth / 2, y, { align: 'center' });
    y += 4.2;
    doc.text('SUB PROGRAMA INGENIERÍA INFORMÁTICA', pageWidth / 2, y, { align: 'center' });
    y += 4.2;
    doc.text('BARINAS ESTADO BARINAS', pageWidth / 2, y, { align: 'center' });
    y += 6;

    // 2. Cuadro de datos de la sesión (Subprograma, Período, Subproyecto, Sección, Profesor, Fecha)
    const subprogramaTxt = String(datosActa.subprograma || 'INGENIERÍA EN INFORMÁTICA').toUpperCase();
    const periodoTxt = String(datosActa.periodo || '').toUpperCase();
    const subproyectoTxt = String(datosActa.subproyecto || 'PROYECTO DE GRADO').toUpperCase();
    const seccionTxt = String(datosActa.seccion || '').toUpperCase();
    const profesorTxt = String(datosActa.profesor || '').toUpperCase();
    const fechaTxt = this.formatearFechaActa(datosActa.fecha);

    doc.autoTable({
      startY: y,
      margin: { left: marginX, right: marginX },
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 8.5,
        textColor: [15, 23, 42],
        lineColor: [30, 41, 59],
        lineWidth: 0.25,
        cellPadding: 2
      },
      columnStyles: {
        0: { cellWidth: contentWidth * 0.58, fontStyle: 'bold' },
        1: { cellWidth: contentWidth * 0.42, fontStyle: 'bold' }
      },
      body: [
        [
          `SUBPROGRAMA: ${subprogramaTxt}`,
          `PERÍODO ACADÉMICO: ${periodoTxt}`
        ],
        [
          `SUBPROYECTO: ${subproyectoTxt}`,
          `SECCIÓN: ${seccionTxt}`
        ],
        [
          `PROFESOR (A): ${profesorTxt}`,
          `FECHA: ${fechaTxt}`
        ]
      ]
    });

    y = doc.lastAutoTable.finalY + 5;

    // 3. Título del formato y leyenda A / M / R
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text('PROGRAMA CIENCIAS BÁSICAS', pageWidth / 2, y, { align: 'center' });
    y += 4.5;
    doc.text('PRESENTACIÓN DE TÍTULOS', pageWidth / 2, y, { align: 'center' });
    y += 4.5;
    doc.setFontSize(8.5);
    doc.text('A = APROBADO / M = MODIFICAR / R = REPROBADO', pageWidth / 2, y, { align: 'center' });
    y += 3.5;

    // 4. Preparación de filas (mínimo 14 filas como el formato oficial)
    const filasDatos = Array.isArray(datosActa.filas) ? datosActa.filas : [];
    const totalFilas = Math.max(14, filasDatos.length);
    const bodyTabla = [];

    for (let i = 0; i < totalFilas; i++) {
      const numStr = String(i + 1).padStart(2, '0');
      const fila = filasDatos[i];
      if (fila) {
        bodyTabla.push([
          numStr,
          fila.cedula || '',
          String(fila.apellidoNombre || '').toUpperCase(),
          fila.t1 || '',
          fila.t2 || '',
          fila.t3 || '',
          fila.observaciones || '',
          ''
        ]);
      } else {
        bodyTabla.push([numStr, '', '', '', '', '', '', '']);
      }
    }

    doc.autoTable({
      startY: y,
      margin: { left: marginX, right: marginX },
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 8,
        textColor: [15, 23, 42],
        lineColor: [30, 41, 59],
        lineWidth: 0.25,
        cellPadding: 1.8,
        valign: 'middle',
        minCellHeight: 7.2
      },
      headStyles: {
        fillColor: [241, 245, 249],
        textColor: [15, 23, 42],
        fontStyle: 'bold',
        halign: 'center'
      },
      columnStyles: {
        0: { cellWidth: 10, halign: 'center', fontStyle: 'bold' }, // N.°
        1: { cellWidth: 21, halign: 'center' },                     // C.I
        2: { cellWidth: 50, halign: 'left' },                       // APELLIDO Y NOMBRE
        3: { cellWidth: 8, halign: 'center', fontStyle: 'bold' },   // T1
        4: { cellWidth: 8, halign: 'center', fontStyle: 'bold' },   // T2
        5: { cellWidth: 8, halign: 'center', fontStyle: 'bold' },   // T3
        6: { cellWidth: 55, halign: 'left' },                       // OBSERVACIONES
        7: { cellWidth: contentWidth - 160, halign: 'center' }      // FIRMA
      },
      head: [
        [
          { content: 'N.°', rowSpan: 2 },
          { content: 'C.I', rowSpan: 2 },
          { content: 'APELLIDO Y NOMBRE', rowSpan: 2 },
          { content: 'T', halign: 'center' },
          { content: 'T', halign: 'center' },
          { content: 'T', halign: 'center' },
          { content: 'OBSERVACIONES', rowSpan: 2 },
          { content: 'FIRMA', rowSpan: 2 }
        ],
        [
          { content: '1', halign: 'center' },
          { content: '2', halign: 'center' },
          { content: '3', halign: 'center' }
        ]
      ],
      body: bodyTabla
    });

    const seccionLimpia = (seccionTxt || 'SECCION').replace(/[^A-Z0-9_-]/gi, '_');
    const fechaLimpia = (datosActa.fecha || this.obtenerFechaHoyISO()).replace(/[^0-9-]/g, '');
    doc.save(`Registro_Defensa_Presencial_${seccionLimpia}_${fechaLimpia}.pdf`);
  }
};