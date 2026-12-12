-- =====================================================================
-- Migración de las novedades cargadas en la app anterior (19 tickets).
-- Ejecutar UNA sola vez, después de schema.sql, en Supabase > SQL Editor.
-- =====================================================================
insert into public.novedades
  (nro, fecha, deposito, tipo, origen, remito, encargado, adm, reclamo, items, obs, estado,
   creado_at, tomado_at, cierre, hist, historico)
select e->>'nro', (e->>'fecha')::date, '', e->>'tipo', e->>'origen', coalesce(e->>'remito',''), e->>'encargado',
       'Emilio Ibarra', (e->>'reclamo')::boolean, e->'items', e->>'obs', e->>'estado',
       to_timestamp((e->>'creadoAt')::bigint / 1000.0),
       case when e->>'estado' in ('PROC','CERR') then to_timestamp((e->'hist'->-1->>'at')::bigint / 1000.0) end,
       e->'cierre', e->'hist', true
from jsonb_array_elements($j$
[
{
"nro": "267",
"fecha": "2026-12-02",
"estado": "PROC",
"tipo": "Cruce de artículos",
"origen": "Conteo / inventario",
"encargado": "Bravo Lucas",
"reclamo": false,
"remito": "",
"creadoAt": 1796234400000,
"items": [
{
"art": "DISCONT - CER RECT 31X60 (1.84) CORATO BLUE 25054IC05001780T BRASIL",
"cant": "11.04",
"cod": "16121501020301",
"sent": "="
},
{
"art": "CER 31X60 (1.84) CORATO BLACK 25054IC05001626S BRASIL",
"cant": "0",
"cod": "16121501020101",
"sent": "="
},
{
"art": "CER 31X60 (1.84) CORATO BEIGE 25054IC05001626S BRASIL",
"cant": "244.72",
"cod": "16121501020201",
"sent": "="
}
],
"obs": "AJUSTAR STOCK — CRUCE DE MERCADERIA ,SE SOLICITA AJUSTAR PARA DEJAR BIEN EL STOK  FISICAMENTE CUENTO CON ESA CANTIDAD EN DEPOSITO | AJUSTAR STOCK — CRUCE DE MERCADERIA ,SE SOLICITA AJUSTAR PARA DEJAR BIEN EL STOK  FISICAMENTE NO AHI NADA",
"hist": [
{
"acc": "Novedad registrada (planilla Excel diciembre)",
"at": 1796234400000,
"nota": "Fecha corregida a 02/12/26: la planilla tenía filas con fecha de noviembre",
"quien": "Emilio Ibarra"
},
{
"acc": "En revisión: abierta por Control de Stock",
"at": 1797039367666,
"nota": "",
"quien": "Administrador general"
}
]
},
{
"nro": "268",
"fecha": "2026-12-11",
"estado": "CERR",
"tipo": "Cruce de artículos",
"origen": "Recepción de proveedor",
"encargado": "Bravo Lucas",
"reclamo": true,
"remito": "",
"creadoAt": 1797012000000,
"cierre": {
"at": 1797039282513,
"comp": "Ajuste de stock",
"fecha": "2026-12-11",
"fotos": [],
"nota": "VERIFICADO POR FLAVIO MEDINA. La imagen del ajuste quedó en la app anterior.",
"nro": "01-111226",
"resp": "Auditoria Interna"
},
"items": [
{
"art": "PASTINA WEBER PRESTIGE NIEVE X 2KG",
"cant": "430",
"cod": "15010202000001",
"sent": "="
},
{
"art": "PASTINA WEBER COLOR NIEVE X 2KG",
"cant": "338",
"cod": "15010102000001",
"sent": "="
}
],
"obs": "AJUSTAR STOCK — LA MERCADERIA SE ENCUENTRA CRUZADA , PROVENIENTE DEL PROVEEDOR",
"hist": [
{
"acc": "Novedad registrada (planilla Excel diciembre)",
"at": 1797012000000,
"nota": "",
"quien": "Emilio Ibarra"
},
{
"acc": "En revisión: abierta por Control de Stock",
"at": 1797038543488,
"nota": "",
"quien": "Administrador general"
},
{
"acc": "Finalizada: aprobada con Ajuste de stock N° 01-111226",
"at": 1797039282513,
"nota": "VERIFICADO POR FLAVIO MEDINA",
"quien": "Administrador general"
}
]
},
{
"nro": "392",
"fecha": "2026-12-02",
"estado": "PEND",
"tipo": "Ajuste a stock exacto (conteo)",
"origen": "Conteo / inventario",
"encargado": "Jimenez Guillermo",
"reclamo": false,
"remito": "",
"creadoAt": 1796234400000,
"items": [
{
"art": "CHAPA GALVA Nº27 DE 3.50MT",
"cant": "1",
"cod": "22170101270350",
"sent": "="
}
],
"obs": "AJUSTAR STOCK — FISICAMENTE SOLO TENGO 1 UNID EN DEPSITO",
"hist": [
{
"acc": "Novedad registrada (planilla Excel diciembre)",
"at": 1796234400000,
"nota": "Fecha corregida a 02/12/26: la planilla tenía filas con fecha de noviembre",
"quien": "Emilio Ibarra"
}
]
},
{
"nro": "393",
"fecha": "2026-12-03",
"estado": "PROC",
"tipo": "Reclasificación a otro artículo",
"origen": "Manipuleo interno",
"encargado": "Guzman Claudio",
"reclamo": false,
"remito": "",
"creadoAt": 1796320800000,
"items": [
{
"art": "HIERRO TORSIONADO Ø 12 MM",
"cant": "92",
"cod": "22050100000120",
"sent": "-"
}
],
"obs": "SACAR DEL STCOK — SE SACO ESA CANTIDAD DEL STOCK PARA TRASFORMARLOS POR KG ( 987 KG )",
"hist": [
{
"acc": "Novedad registrada (planilla Excel diciembre)",
"at": 1796320800000,
"nota": "",
"quien": "Emilio Ibarra"
},
{
"acc": "En proceso en Control de Stock",
"at": 1796320800000,
"nota": "N° de movimiento informado en la planilla: 4764067. Falta cerrar con foto del ajuste.",
"quien": ""
}
]
},
{
"nro": "411",
"fecha": "2026-12-10",
"estado": "PROC",
"tipo": "Mal estado de origen – pasar a dev. proveedor",
"origen": "Otro",
"encargado": "Gomez Fernando",
"reclamo": true,
"remito": "",
"creadoAt": 1796925600000,
"items": [
{
"art": "PUERTA PLACA M M 80X7 DEKA IZQ",
"cant": "3",
"cod": "23302010000202",
"sent": ">"
},
{
"art": "PUERTA PLACA M M 80X7 DEKA DER",
"cant": "1",
"cod": "23302010000201",
"sent": ">"
},
{
"art": "PUERTA PLACA M M 70X7 DEKA DER",
"cant": "1",
"cod": "23302010000101",
"sent": ">"
}
],
"obs": "MARCO DOBLADO — PASAR AL DEPOSITO DEVOL A PROVEEDOR",
"hist": [
{
"acc": "Novedad registrada (planilla Excel diciembre)",
"at": 1796925600000,
"nota": "",
"quien": "Emilio Ibarra"
},
{
"acc": "En revisión: abierta por Control de Stock",
"at": 1797039635560,
"nota": "",
"quien": "Administrador general"
}
]
},
{
"nro": "501",
"fecha": "2026-12-03",
"estado": "PEND",
"tipo": "Sobrante físico – agregar al stock",
"origen": "Conteo / inventario",
"encargado": "Morales Victor",
"reclamo": false,
"remito": "",
"creadoAt": 1796320800000,
"items": [
{
"art": "CHAPA GALVA Nº25 DE 12.00MT",
"cant": "12",
"cod": "22170101251200",
"sent": "+"
}
],
"obs": "AGREGAR AL STOCK — AGREGAR FISICAMENTE TENEMOS 12",
"hist": [
{
"acc": "Novedad registrada (planilla Excel diciembre)",
"at": 1796320800000,
"nota": "",
"quien": "Emilio Ibarra"
}
]
},
{
"nro": "502",
"fecha": "2026-12-04",
"estado": "PROC",
"tipo": "Pasar a outlet (venta con falla)",
"origen": "Manipuleo interno",
"encargado": "Guillermo Jimenez",
"reclamo": false,
"remito": "",
"creadoAt": 1796407200000,
"items": [
{
"art": "CHAPA T101 GALVA Nº25 DE 1.50MT",
"cant": "1",
"cod": "22170201250150",
"sent": ">"
},
{
"art": "CHAPA GALVA Nº25 DE 4.00 MT",
"cant": "1",
"cod": "22170101250400",
"sent": ">"
}
],
"obs": "MOVER A OUTLET — SE CORTO CHAPA QUE PRESENTABA FALLA DE FABRICA ( PERFORACION ) PARASLA PARA VENTA OUTLET | MOVER A OUTLET — CHAPA DOBLADA POR EL VIENTO",
"hist": [
{
"acc": "Novedad registrada (planilla Excel diciembre)",
"at": 1796407200000,
"nota": "",
"quien": "Emilio Ibarra"
},
{
"acc": "En revisión: abierta por Control de Stock",
"at": 1797039668297,
"nota": "",
"quien": "Administrador general"
}
]
},
{
"nro": "260",
"fecha": "2026-11-30",
"estado": "CERR",
"tipo": "Ajuste a stock exacto (conteo)",
"origen": "Conteo / inventario",
"encargado": "Bravo Lucas",
"reclamo": false,
"remito": "",
"creadoAt": 1796061600000,
"cierre": {
"at": 1796061600000,
"comp": "Ajuste de stock",
"fecha": "2026-11-30",
"fotos": [],
"nota": "Migrado de planilla: fecha real del ajuste no registrada.",
"nro": "13924 / 13925",
"resp": "Chazarreta Daniel"
},
"items": [
{
"art": "PASTINA WEBER COLOR TERRACOTA X 5 KG",
"cant": "177",
"cod": "15010105000010",
"sent": "-"
},
{
"art": "CER 35X35 2º (2.2) TRAVERTINO PLUS GRIS",
"cant": "2.2",
"cod": "16090001020401",
"sent": "-"
}
],
"obs": "AJUSTAR STOCK — REAJUSTAR PASTINAS",
"hist": [
{
"acc": "Novedad registrada (planilla Excel)",
"at": 1796061600000,
"nota": "",
"quien": "Emilio Ibarra"
},
{
"acc": "Cerrada con N° 13924 / 13925",
"at": 1796061600000,
"nota": "Sin foto del ajuste en la planilla original",
"quien": "Chazarreta Daniel"
}
]
},
{
"nro": "264",
"fecha": "2026-11-11",
"estado": "CERR",
"tipo": "Rotura / mal estado",
"origen": "Recepción de proveedor",
"encargado": "Bravo Lucas",
"reclamo": true,
"remito": "",
"creadoAt": 1794420000000,
"cierre": {
"at": 1794420000000,
"comp": "Ajuste de stock",
"fecha": "2026-11-11",
"fotos": [],
"nota": "Migrado de planilla: fecha real del ajuste no registrada.",
"nro": "4737104 / 4737112",
"resp": "Chazarreta Daniel"
},
"items": [
{
"art": "PASTINA WEBER COLOR BEIGE X 2KG",
"cant": "43",
"cod": "15010102000002",
"sent": "-"
},
{
"art": "PASTINA WEBER COLOR CHAMPAGNE X 2KG",
"cant": "39",
"cod": "15010102000006",
"sent": "-"
}
],
"obs": "MAL ESTADO ROTAS Y DURAS — PROVENIENTE DESDE EL PROVEEDOR LAS CUALES FUERON RECONOCIDAS",
"hist": [
{
"acc": "Novedad registrada (planilla Excel)",
"at": 1794420000000,
"nota": "",
"quien": "Emilio Ibarra"
},
{
"acc": "Cerrada con N° 4737104 / 4737112",
"at": 1794420000000,
"nota": "Sin foto del ajuste en la planilla original",
"quien": "Chazarreta Daniel"
}
]
},
{
"nro": "383",
"fecha": "2026-11-17",
"estado": "CERR",
"tipo": "Ajuste a stock exacto (conteo)",
"origen": "Conteo / inventario",
"encargado": "Guillermo Jimenez",
"reclamo": false,
"remito": "",
"creadoAt": 1794938400000,
"cierre": {
"at": 1794938400000,
"comp": "Ajuste de stock",
"fecha": "2026-11-17",
"fotos": [],
"nota": "Migrado de planilla: fecha real del ajuste no registrada.",
"nro": "4744297",
"resp": "Chazarreta Daniel"
},
"items": [
{
"art": "CHAPA T101 PREP VERDE Nº25 DE 10.00MT",
"cant": "15",
"cod": "22170206251000",
"sent": "-"
}
],
"obs": "STOCK EXACTO — AJUSTAR POR LA CANTIDAD EXACTA QUE HAIy EN DEPOSITO",
"hist": [
{
"acc": "Novedad registrada (planilla Excel)",
"at": 1794938400000,
"nota": "",
"quien": "Emilio Ibarra"
},
{
"acc": "Cerrada con N° 4744297",
"at": 1794938400000,
"nota": "Sin foto del ajuste en la planilla original",
"quien": "Chazarreta Daniel"
}
]
},
{
"nro": "385",
"fecha": "2026-11-11",
"estado": "CERR",
"tipo": "Sobrante físico – agregar al stock",
"origen": "Conteo / inventario",
"encargado": "Guillermo Jimenez",
"reclamo": false,
"remito": "",
"creadoAt": 1794420000000,
"cierre": {
"at": 1794420000000,
"comp": "Ajuste de stock",
"fecha": "2026-11-11",
"fotos": [],
"nota": "Migrado de planilla: fecha real del ajuste no registrada.",
"nro": "4736497",
"resp": "Chazarreta Daniel"
},
"items": [
{
"art": "CHAPA GALVA Nº27 DE 3.00MT",
"cant": "103",
"cod": "22170101270300",
"sent": "+"
}
],
"obs": "INFORMO QUE FISICAMENTE TENGO ESA CANTIDAD — AGREGAR AL STOCK",
"hist": [
{
"acc": "Novedad registrada (planilla Excel)",
"at": 1794420000000,
"nota": "",
"quien": "Emilio Ibarra"
},
{
"acc": "Cerrada con N° 4736497",
"at": 1794420000000,
"nota": "Sin foto del ajuste en la planilla original",
"quien": "Chazarreta Daniel"
}
]
},
{
"nro": "387",
"fecha": "2026-11-12",
"estado": "CERR",
"tipo": "Sobrante físico – agregar al stock",
"origen": "Conteo / inventario",
"encargado": "Jimenez Guillermo",
"reclamo": false,
"remito": "",
"creadoAt": 1794506400000,
"cierre": {
"at": 1794506400000,
"comp": "Ajuste de stock",
"fecha": "2026-11-12",
"fotos": [],
"nota": "Migrado de planilla: fecha real del ajuste no registrada.",
"nro": "4738142",
"resp": "Franco Luna"
},
"items": [
{
"art": "CHAPA T101 GALVA Nº25 DE 3.00MT",
"cant": "23",
"cod": "22170201250300",
"sent": "+"
}
],
"obs": "AGREGAR AL STOCK — SE CONTO ESA CANTIDAD , AGREGAR AL STOCK",
"hist": [
{
"acc": "Novedad registrada (planilla Excel)",
"at": 1794506400000,
"nota": "",
"quien": "Emilio Ibarra"
},
{
"acc": "Cerrada con N° 4738142",
"at": 1794506400000,
"nota": "Sin foto del ajuste en la planilla original",
"quien": "Franco Luna"
}
]
},
{
"nro": "402",
"fecha": "2026-11-03",
"estado": "CERR",
"tipo": "Mal estado de origen – pasar a dev. proveedor",
"origen": "Recepción de proveedor",
"encargado": "Fernando Gomez",
"reclamo": true,
"remito": "",
"creadoAt": 1793728800000,
"cierre": {
"at": 1793728800000,
"comp": "Transferencia entre depósitos",
"fecha": "2026-11-03",
"fotos": [],
"nota": "Migrado de planilla: fecha real del ajuste no registrada.",
"nro": "101-13830",
"resp": "Morales Eduardo"
},
"items": [
{
"art": "AISLANTE ESPUMA ALUMINIZADA SIMPLE 1X20 10MM MEXPOL",
"cant": "1",
"cod": "3040501010010",
"sent": ">"
}
],
"obs": "PASAR A DEP DEVOL A PROVEEDOR — MAL ESTADO",
"hist": [
{
"acc": "Novedad registrada (planilla Excel)",
"at": 1793728800000,
"nota": "",
"quien": "Emilio Ibarra"
},
{
"acc": "Cerrada con N° 101-13830",
"at": 1793728800000,
"nota": "Sin foto del ajuste en la planilla original",
"quien": "Morales Eduardo"
}
]
},
{
"nro": "405",
"fecha": "2026-11-11",
"estado": "CERR",
"tipo": "Mal estado de origen – pasar a dev. proveedor",
"origen": "Recepción de proveedor",
"encargado": "Gomez Fernando",
"reclamo": true,
"remito": "",
"creadoAt": 1794420000000,
"cierre": {
"at": 1794420000000,
"comp": "Transferencia entre depósitos",
"fecha": "2026-11-11",
"fotos": [],
"nota": "Migrado de planilla: fecha real del ajuste no registrada.",
"nro": "101-13856",
"resp": "Franco Luna"
},
"items": [
{
"art": "FER-PUERTA PLACA MARCO ALUMINIO 80 DER",
"cant": "3",
"cod": "23404010100001",
"sent": ">"
},
{
"art": "FER-PUERTA PLACA MARCO ALUMINIO 80 IZQ",
"cant": "2",
"cod": "23404010100002",
"sent": ">"
},
{
"art": "FER-PUERTA PLACA MARCO ALUMINIO 70 DER",
"cant": "2",
"cod": "23404010100101",
"sent": ">"
},
{
"art": "FER-PUERTA PLACA MARCO ALUMINIO 70 IZQ",
"cant": "8",
"cod": "23404010100102",
"sent": ">"
}
],
"obs": "PASAR A DEP DEVOLUCION PROVEEDOR\n POR MAL ESTADO — VINIERON EN MAL ESTADO DESDE EL PROVEEDOR  RMTO OBSERVADO",
"hist": [
{
"acc": "Novedad registrada (planilla Excel)",
"at": 1794420000000,
"nota": "",
"quien": "Emilio Ibarra"
},
{
"acc": "Cerrada con N° 101-13856",
"at": 1794420000000,
"nota": "Sin foto del ajuste en la planilla original",
"quien": "Franco Luna"
}
]
},
{
"nro": "406",
"fecha": "2026-11-12",
"estado": "CERR",
"tipo": "Mal estado de origen – pasar a dev. proveedor",
"origen": "Recepción de proveedor",
"encargado": "Gomez Fernando",
"reclamo": true,
"remito": "3-23843",
"creadoAt": 1794506400000,
"cierre": {
"at": 1794506400000,
"comp": "Transferencia entre depósitos",
"fecha": "2026-11-12",
"fotos": [],
"nota": "Migrado de planilla: fecha real del ajuste no registrada.",
"nro": "101-13857",
"resp": "Franco Luna"
},
"items": [
{
"art": "HER-VENTANA ALUM CORREDIZA V/ENT 0.60X0.40",
"cant": "1",
"cod": "23204010100406",
"sent": ">"
}
],
"obs": "MOVER A DEP DEVOL A PROVEEDOR — SE RECIBIO EL DIA 12/11 CON RMTO 3-23843 EN MAL ESTADO",
"hist": [
{
"acc": "Novedad registrada (planilla Excel)",
"at": 1794506400000,
"nota": "",
"quien": "Emilio Ibarra"
},
{
"acc": "Cerrada con N° 101-13857",
"at": 1794506400000,
"nota": "Sin foto del ajuste en la planilla original",
"quien": "Franco Luna"
}
]
},
{
"nro": "409",
"fecha": "2026-11-25",
"estado": "CERR",
"tipo": "Reclasificación a otro artículo",
"origen": "Manipuleo interno",
"encargado": "Muga Jorge",
"reclamo": false,
"remito": "",
"creadoAt": 1795629600000,
"cierre": {
"at": 1795629600000,
"comp": "Ajuste de stock",
"fecha": "2026-11-25",
"fotos": [],
"nota": "Migrado de planilla: fecha real del ajuste no registrada.",
"nro": "4764085",
"resp": "Chazarreta Daniel"
},
"items": [
{
"art": "WEBER REV FINO X 25 KG",
"cant": "18",
"cod": "12010100000001",
"sent": "-"
}
],
"obs": "MAL ESTADO — PASAR AL ART EMBOLSADO",
"hist": [
{
"acc": "Novedad registrada (planilla Excel)",
"at": 1795629600000,
"nota": "",
"quien": "Emilio Ibarra"
},
{
"acc": "Cerrada con N° 4764085",
"at": 1795629600000,
"nota": "Sin foto del ajuste en la planilla original",
"quien": "Chazarreta Daniel"
}
]
},
{
"nro": "410",
"fecha": "2026-11-26",
"estado": "CERR",
"tipo": "Rotura / mal estado",
"origen": "Entrega a cliente",
"encargado": "Coria Santiago",
"reclamo": false,
"remito": "",
"creadoAt": 1795716000000,
"cierre": {
"at": 1795716000000,
"comp": "Ajuste de stock",
"fecha": "2026-11-26",
"fotos": [],
"nota": "Migrado de planilla: fecha real del ajuste no registrada.",
"nro": "13926",
"resp": "Chazarreta Daniel"
},
"items": [
{
"art": "PUERTA PLACA M M 80X7 DEKA IZQ",
"cant": "1",
"cod": "23302010000202",
"sent": "-"
}
],
"obs": "DETALLE EN EL MARCO ( CURVATURA ) — A LA HORA DE ENTREGAR A CLTE SE OBSERVA 1 PUERTA CON LA\n CURVATURA EN EL MARCO SACAR DEL STOCK",
"hist": [
{
"acc": "Novedad registrada (planilla Excel)",
"at": 1795716000000,
"nota": "",
"quien": "Emilio Ibarra"
},
{
"acc": "Cerrada con N° 13926",
"at": 1795716000000,
"nota": "Sin foto del ajuste en la planilla original",
"quien": "Chazarreta Daniel"
}
]
},
{
"nro": "451",
"fecha": "2026-11-14",
"estado": "CERR",
"tipo": "Cruce de artículos",
"origen": "Recepción de proveedor",
"encargado": "Zarate E",
"reclamo": true,
"remito": "",
"creadoAt": 1794679200000,
"cierre": {
"at": 1794679200000,
"comp": "Ajuste de stock",
"fecha": "2026-11-14",
"fotos": [],
"nota": "Migrado de planilla: fecha real del ajuste no registrada.",
"nro": "4742090",
"resp": "Chazarreta Daniel"
},
"items": [
{
"art": "PIAZZA 10017NE MONOC EMBLEM COCINA MESADA CUERPO C/MANG FLEX NEGRO",
"cant": "0",
"cod": "26120301020109",
"sent": "-"
}
],
"obs": "NO AHI FISICAMENTE  \nCRUCE DE MERCADERIA DESDE PROVEEDOR — EL CRUCE DE MERCADERIA  SE PRODUCE DESDE FABRICA YA QUE \nLAS CAJAS LLEGARON MAL ROTULADAS (10027NE) REALIZAR EL RECLAMO CORRESPONDIENTE 6 UNID FIDICA EN DEP.",
"hist": [
{
"acc": "Novedad registrada (planilla Excel)",
"at": 1794679200000,
"nota": "",
"quien": "Emilio Ibarra"
},
{
"acc": "Cerrada con N° 4742090",
"at": 1794679200000,
"nota": "Sin foto del ajuste en la planilla original",
"quien": "Chazarreta Daniel"
}
]
},
{
"nro": "452",
"fecha": "2026-11-14",
"estado": "CERR",
"tipo": "Rotura / mal estado",
"origen": "Manipuleo interno",
"encargado": "Zarate E",
"reclamo": false,
"remito": "",
"creadoAt": 1794679200000,
"cierre": {
"at": 1794679200000,
"comp": "Ajuste de stock",
"fecha": "2026-11-14",
"fotos": [],
"nota": "Migrado de planilla: fecha real del ajuste no registrada.",
"nro": "13868 / 4742199",
"resp": "Chazarreta Daniel"
},
"items": [
{
"art": "HIDROFUGO SIKA 1 X 5 KG",
"cant": "1",
"cod": "11020101000005",
"sent": "-"
},
{
"art": "DILUYENTE CAUCHO CLORADO  X 1 LTS (2752-00100)",
"cant": "26",
"cod": "38042102275201",
"sent": "-"
},
{
"art": "DILUYENTE DEMARMEX X 4LT (2751-00400)",
"cant": "9",
"cod": "38042103010104",
"sent": "-"
}
],
"obs": "ROTURA — SE OBSERVO 1 UNID ROTA DENTRO DE LA CAJA",
"hist": [
{
"acc": "Novedad registrada (planilla Excel)",
"at": 1794679200000,
"nota": "",
"quien": "Emilio Ibarra"
},
{
"acc": "Cerrada con N° 13868 / 4742199",
"at": 1794679200000,
"nota": "Sin foto del ajuste en la planilla original",
"quien": "Chazarreta Daniel"
}
]
}
]
$j$::jsonb) as e
where not exists (select 1 from public.novedades n where n.nro = e->>'nro' and n.fecha = (e->>'fecha')::date);
