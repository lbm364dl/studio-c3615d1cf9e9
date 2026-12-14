import * as THREE from 'three';
import { furnish, bakeTexture } from './decor.mjs?v=19321fcf0515'; // subir el número al cambiar decor.mjs: el navegador lo guarda en caché
// Techo: 2,445–2,485 medido en salón y dormitorios (02/12/2026); la cocina baja a 2,335.
const CEIL = 2.46;
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js';
import { Walker } from './walking.mjs?v=9880ceebedd4';
import { Reflector } from './vendor/Reflector.js';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';
import { OrbitControls } from 'three/addons/OrbitControls.js';

// ───────────────────────────── Estado y preferencias ─────────────────────────────
// Todo el modelo está en metros: x de izquierda a derecha tal como está dibujado el plano,
// z desde la fachada de dormitorios y cocina hacia la puerta de entrada.
const $ = (id) => document.getElementById(id),
  BASE_AREA = 36.2958; // suma de suelos del modelo, sin muros ni balcón
const STORAGE_KEY = 'homestudio.studio.v5';
const defaults = {
  scale: 100,
  walls: 1.05,
  palette: 'existing',
  furniture: true,
  labels: true,
  livingLayout: 'va',
  bed1Layout: 'desknight',
  measured: {},
};
let saved = {};
try {
  saved = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
} catch {}
const state = { ...defaults, ...saved };
// Muebles reales del salón (precios vistos el 16/11/2026). De aquí salen la lista del panel
// lateral y la ficha que aparece al pulsar un mueble en 3D; decor.mjs etiqueta cada malla con `id`.
const PRODUCTS = [
  {
    id: 'sofasalt',
    name: 'Sofá cama SALTSJÖBADEN, Fridtuna beige claro (185 cm, 161 entre brazos)',
    seller: 'IKEA',
    price: 899,
    dims: '185 × 105 × 100 cm · brazos rectos de 13 cm (161 cm libres entre brazos) · asiento a 46 cm con muelles ensacados · abierto ~208 cm · cama king de 161 × 198 cm · almacenaje bajo la cama',
    note: 'Decisión definitiva (14/12/2026): funda lisa Fridtuna beige claro (ref. s09602704, misma tela que la silla TONSTAD; alternativa económica Vittangi beige claro/blanco a 699 €, s59621432). En casa va pegado a la pared del baño, lo que sujeta los cojines de respaldo (100 cm) mucho mejor que en exposición. Brazos de 13 cm, 161 cm útiles (3 adultos), cama king 161 × 198 cm con muelles ensacados y funda lavable. Puerta de entrada libre (90°) en los cinco modos.',
    url: 'https://www.ikea.com/es/es/p/saltsjobaden-sofa-cama-2-plazas-fridtuna-beige-claro-s09602704/',
  },
  {
    id: 'ulisse',
    name: 'Mesa de centro elevable y extensible Voleró Ulisse Mediano, Roble claro',
    seller: 'Amazon',
    price: 469,
    dims: '110 × 60 cm cerrada → 110 × 120 cm abierta · altura continua 27–76 cm con pistón de gas · 43 kg · 4 ruedas (2 con freno)',
    note: 'Decisión final (4,7/5 con 128 opiniones). Sirve de mesa de centro baja (40 cm), mesa para comer dos viendo la tele (64 cm) y mesa de comedor para 6–7 (110 × 120 a 66 cm). En el 3D puedes subirla y bajarla pulsando sobre ella. Acabado Roble claro moderno a juego con el BESTÅ y la silla TONSTAD (alternativa en Blanco lacado a 419 €, ASIN B0CVL3H6PH).',
    url: 'https://www.amazon.es/dp/B0DHXLQCMF',
  },
  {
    id: 'bench',
    name: 'Banco con almacenaje VALTORP, Viarp beige / marrón (103 × 46 × 47 cm)',
    seller: 'IKEA',
    price: 169,
    dims: '103 × 46 × 47 cm · asiento 42 cm de fondo · espuma firme 30 kg/m³ · gran baúl bajo tapa',
    note: 'Decisión definitiva (14/12/2026; visto en Vallecas, ref. 005.623.40). Gana a 2 pufs (FÖRLUNDA 41 cm / JÄRRESTAD 42 cm) por tres motivos clave: 1) altura real de comedor (47 cm, clavado con los 46 cm del SALTSJÖBADEN frente a pufs bajos); 2) queda enrasado al milímetro con el fondo del sofá (105 cm) y el marco de la puerta dejando 8 cm detrás para las cortinas y 8 cm hasta el sofá; 3) un volumen limpio y firme en vez de dos taburetes sueltos en 9 m². Alternativa económica: 2× FÖRLUNDA (98 €) o HOMCOM 61 L (82,63 €).',
    url: 'https://www.ikea.com/es/es/p/valtorp-banco-con-almacenaje-viarp-beige-marron-00562340/',
  },
  {
    id: 'salonchair',
    name: 'Silla plegable acolchada FRÖSVI, blanco / Knisa gris claro',
    seller: 'IKEA',
    price: 29.99,
    qty: 2,
    dims: '43 × 49 × 78 cm · asiento Y respaldo acolchados · probada 110 kg · plegada solo 8 cm',
    note: 'Decisión definitiva (14/12/2026): 2 unidades (59,98 € total, 122 uds en Vallecas). Tanto el asiento como el respaldo van acolchados. Combinadas con la silla tapizada TONSTAD del dormitorio 1, hasta 5 personas comen todas con respaldo, y en lleno total (6–7) se suma el banco VALTORP. Plegadas ocupan ~16 cm entre las dos (caben en el arcón del canapé BRIMNES o tras la puerta).',
    url: 'https://www.ikea.com/es/es/p/frosvi-silla-plegable-blanco-knisa-gris-claro-20534332/',
  },
  {
    id: 'sofa3',
    name: 'Sofá cama ÄLVDALEN de 3 plazas, Knisa beige grisáceo (alternativa económica)',
    seller: 'IKEA',
    price: 349,
    dims: '194 × 82 × 81 cm · asiento a 42, sin brazos · abierto 135 · cama 135 × 194 · arcón',
    note: 'Alternativa económica si se renuncia a brazos y se acepta el asiento bajo de 42 cm tras probarlo en tienda.',
    url: 'https://www.ikea.com/es/es/p/alvdalen-sofa-cama-3-plazas-knisa-beige-grisaceo-50530648/',
    optional: true,
  },
  {
    id: 'sofatg',
    name: 'Sofá cama con chaise longue TEGLHUSE (descartado)',
    seller: 'JYSK',
    price: 500,
    dims: '220 × 84/152 × 83 cm',
    note: 'Descartado: la chaise fija empuja la mesa contra la puerta de entrada.',
    url: 'https://jysk.es/salon/sofas-cama/sofa-cama-chaise-longue-teglhuse-tela-gris',
    optional: true,
  },
  {
    id: 'sofatr',
    name: 'Sofá cama apertura italiana Shiito FREE (alternativa)',
    seller: 'Shiito',
    price: 745.21,
    dims: '202 × 100 × 109 cm · asiento a 48 · abierto 212 · cama 140 × 190 × 12 cm',
    note: 'Alternativa intermedia (745,21 € + 75,99 € subida = 821,20 €, sin montaje; 158 cm entre brazos).',
    url: 'https://www.shiito.com/sofa-cama-italiano-3-plazas-tapizado-en-tela-con-colchon-de-12-cm-free',
    optional: true,
  },
  {
    id: 'cushions',
    name: 'Fundas de cojín DYTÅG, lino sin blanquear, 50 × 50',
    seller: 'IKEA',
    price: 14.99,
    qty: 2,
    dims: '50 × 50 cm · rellenos aparte',
    note: 'Dos cojines de lino natural sin blanquear que aportan calidez y textura sobre la funda de algodón blanco crudo del SALTSJÖBADEN.',
    url: 'https://www.ikea.com/es/es/p/dytag-funda-cojin-sin-blanquear-20625445/',
  },
  {
    id: 'table',
    name: 'Mesa extensible TONSTAD, chapa de roble (sustituida)',
    seller: 'IKEA',
    price: 199,
    dims: '70 × 80 → 120 cm · 75 de alto',
    url: 'https://www.ikea.com/es/es/p/tonstad-mesa-extensible-chapa-roble-10562504/',
    optional: true,
  },
  {
    id: 'chair',
    name: 'Silla BERGMUND, efecto roble / Hallarp beige (sustituida)',
    seller: 'IKEA',
    price: 85,
    qty: 2,
    dims: '52 × 59 × 95 cm',
    url: 'https://www.ikea.com/es/es/p/bergmund-silla-efecto-roble-hallarp-beige-s39388081/',
    optional: true,
  },
  {
    id: 'rug',
    name: 'Alfombra LOHALS, yute natural, 160 × 230',
    seller: 'IKEA',
    price: 69.99,
    dims: '160 × 230 cm · 100 % yute',
    note: 'Entre el sofá y la mesa, con las patas delanteras del sofá encima. Base antideslizante STOPP FILT aparte.',
    url: 'https://www.ikea.com/es/es/p/lohals-alfombra-natural-50277393/',
  },
  {
    id: 'curtains',
    name: 'Cortinas DYTÅG, lino, blanco, 145 × 300 (pareja)',
    seller: 'IKEA',
    price: 79.99,
    dims: '2 paños de 145 × 300 cm · cinta de fruncir',
    note: 'Desde el techo hasta el suelo, a los lados de la ventana: hay que cortarlas a unos 2,40.',
    url: 'https://www.ikea.com/es/es/p/dytag-cortinas-pack-2-unidades-blanco-con-cinta-fruncir-20466719/',
  },
  {
    id: 'mirror',
    name: 'Espejo NISSEDAL, blanco, 65 × 150',
    seller: 'IKEA',
    price: 49.99,
    dims: '65 × 150 cm',
    note: 'En la pared de enfrente de la ventana, donde empieza el pasillo: refleja la ventana y lleva su luz al fondo del salón.',
    url: 'https://www.ikea.com/es/es/p/nissedal-espejo-blanco-10320317/',
  },
  {
    id: 'pendant',
    name: 'Lámpara de techo NARRKOLV, ratán, Ø56',
    seller: 'IKEA',
    price: 49.99,
    dims: 'Ø56 cm',
    note: 'Opcional: sobre la mesa, si hay punto de luz. Da menos luz que el panel JETSTRÖM.',
    url: 'https://www.ikea.com/es/es/p/narrkolv-lampara-techo-ratan-00594341/',
    optional: true,
  },
  {
    id: 'coffeetable',
    name: 'Mesitas nido SONGMICS, juego de 2 (sustituidas)',
    seller: 'Amazon',
    price: 29.99,
    dims: 'Ø45 × 50 y Ø34,5 × 35,5 cm',
    url: 'https://www.amazon.es/dp/B077XGF7YL',
    optional: true,
  },
  {
    id: 'pouf',
    name: 'Puf FÖRLUNDA con almacenaje, beige (sustituidos)',
    seller: 'IKEA',
    price: 49,
    qty: 2,
    dims: 'Ø44 × 41 cm',
    url: 'https://www.ikea.com/es/es/p/forlunda-puf-con-almacenaje-vissle-beige-30552764/',
    optional: true,
  },
  {
    id: 'shoe',
    name: 'Zapatero volado BESTÅ 60 × 22 × 64 cm, puerta palillería BJÖRKÖVIKEN chapa roble',
    seller: 'IKEA',
    price: 105,
    dims: '60 × 22 × 64 cm · estructura blanca 60×20×64 (602.459.19, 25 €) + riel pared (704.883.18, 5 €) + puerta BJÖRKÖVIKEN chapa roble 60×64 (606.386.10, 45 €) + bisagras cierre suave/presión (802.612.58, 15 €) + 3× balda 56×16 (402.955.52, 15 €)',
    note: 'Decisión definitiva (14/12/2026): hermano gemelo exacto del mueble volado de la tele con la misma puerta de palillería vertical BJÖRKÖVIKEN de chapa de roble. Encaja en los 65 cm de la pared de la puerta con solo 22 cm de fondo (6 cm menos que el BISSA), colgado a 25 cm del suelo sin patas y con bisagras en el lado de la puerta para abrir hacia el centro sin rozar el mueble de TV. Caben 6–8 pares de lado.',
    url: 'https://www.ikea.com/es/es/p/bjorkoviken-puerta-chapa-roble-60638610/',
  },
  {
    id: 'coatrack',
    name: 'Perchero de pared HÖVOLM, roble, 6 pomos',
    seller: 'IKEA',
    price: 19.99,
    dims: '57 × 5 × 5 cm',
    note: 'En la pared de la tele, junto a la entrada, detrás de la puerta abierta y sin tapar el cuadro eléctrico. Pegado a la esquina, a 14 cm de la tele; los abrigos, en los pomos del lado de la tele.',
    url: 'https://www.ikea.com/es/es/p/hovolm-perchero-con-6-pomos-roble-10500059/',
  },
  {
    id: 'tray',
    name: 'Bandeja de cama RESGODS, bambú (sustituidas)',
    seller: 'IKEA',
    price: 14.99,
    qty: 2,
    dims: '52 × 29 × 25,5 cm · patas plegables',
    url: 'https://www.ikea.com/es/es/p/resgods-bandeja-cama-bambu-30444468/',
    optional: true,
  },
  {
    id: 'tv',
    name: 'Tele TCL 65Q6C, 65" QD-Mini LED (Google TV, 144 Hz, Onkyo 2.1)',
    seller: 'Amazon',
    price: 599,
    dims: '144,4 × 83,2 × 5,6 cm · ~18 kg · VESA 300 × 300 · Google TV nativo · 144 Hz VRR · Onkyo 2.1',
    note: 'Decisión 10/12/2026 (4,5/5 con 1.700+ reseñas). Ahorra 676 € frente a la Hisense 75" y pasa a Google TV nativo (libertad total para instalar apps/APKs). A 2,17 m del sofá llena 33° de campo visual (+69 % de superficie frente a una 50"), tapa la toma de la pared al 100 %, baja a altura ergonómica (borde inferior 85 cm, centro 1,27 m) y sube fácil por la escalera del 2.º. Alternativa gama alta en 65" con 1.152 zonas y sonido Bang & Olufsen: TCL 65C7L (929 €, B0GVSMZR1J).',
    url: 'https://www.amazon.es/dp/B0DXQ27X44',
  },
  {
    id: 'tvunit',
    name: 'Mueble volado TV BESTÅ 180 × 22 × 38, blanco + 2 puertas BJÖRKÖVIKEN roble y módulo central abierto',
    seller: 'IKEA',
    price: 180,
    dims: '180 × 22 × 38 cm · 3× estructura 60×20×38 (002.459.17) + 3× riel (704.883.18) + 2× puerta chapa roble BJÖRKÖVIKEN (106.386.17) + 2× bisagras presión (802.612.58) + 3× balda (402.955.52)',
    note: 'Decisión definitiva (14/12/2026; ahorra 45 € y 100 % en stock en Vallecas). ¿Por qué volado de 22 cm y tele colgada en vez de mueble de suelo? Porque la peana de la TCL 65Q6C mide 29,6 cm de fondo, obligando a un mueble de suelo de ~40–42 cm que dejaría solo 19 cm invivibles con el sofá cama abierto (vs 39 cm reales y 61 cm a nivel de pies con el BESTÅ volado). Dejar el módulo central ABIERTO (sin puerta ni trasera fina) resuelve al 100 % el calor y el Wi-Fi de router + mini-PC + regleta sin taladrar nada.',
    url: 'https://www.ikea.com/es/es/p/besta-estructura-blanco-00245917/',
  },
  {
    id: 'mount',
    name: "Soporte Vogel's TVM 5405",
    seller: 'Amazon',
    price: 56.9,
    dims: 'Fijo, a 1,5 cm de la pared · de 32 a 77", hasta 75 kg, VESA hasta 400 × 400',
    note: 'Precio comprobado el 10/12/2026. Usar junto a la regleta con enchufe extraplano para que la clavija quepa detrás de la tele.',
    url: 'https://www.amazon.es/dp/B09ZY4FRMN',
  },
  {
    id: 'powerstrip',
    name: 'Regleta 6 tomas con enchufe extraplano deleyCON, blanco, 1,4 m',
    seller: 'Amazon',
    price: 17.34,
    dims: '6 tomas Schuko con interruptor · clavija extraplana · cable 1,4 m',
    note: 'Resuelve el hueco de 1,5 cm detrás de la tele colgada y alimenta tele, tira LED, router y mini-PC desde la única toma del salón (4,7/5).',
    url: 'https://www.amazon.es/dp/B09H8ZWK1R',
  },
  {
    id: 'heater',
    name: 'Convector de pared Cecotec ReadyWarm 6650 Crystal Connection, 1.000 W (descartado por ahora)',
    seller: 'MediaMarkt',
    price: 74.9,
    dims: '47,5 × 9 × 43 cm · 1.000 W · wifi · programable',
    note: 'Quitado por ahora (10/12/2026) para dejar la pared de la tele completamente limpia. Si hace falta en invierno se puede añadir más adelante (de pared en el hueco de 54 cm o portátil con patas).',
    url: 'https://www.mediamarkt.es/es/search.html?query=cecotec%20readywarm%206650',
    optional: true,
  },
  {
    id: 'ceilinglight',
    name: 'Panel LED de techo JETSTRÖM 60 × 60',
    seller: 'IKEA',
    price: 79.99,
    dims: '60 × 60 × 5,5 cm · 4600 lm · 38 W · de 2200 a 4000 K',
    note: 'Regulable. Va en el punto de luz del techo; el mando se compra aparte.',
    url: 'https://www.ikea.com/es/es/p/jetstrom-panel-iluminacion-led-techo-inteligente-regulacion-intensidad-luminosa-espectro-blanco-60536008/',
  },
  {
    id: 'remote',
    name: 'Mando BILRESA con rueda',
    seller: 'IKEA',
    price: 8.99,
    dims: 'Para encender, regular y cambiar el tono de la luz',
    url: 'https://www.ikea.com/es/es/p/bilresa-mando-distancia-blanco-inteligente-rueda-desplazamiento-70604172/',
  },
  {
    id: 'ledstrip',
    name: 'Tira LED Wi-Fi TP-Link Tapo L900-5, 5 m (recortable a 4 m)',
    seller: 'Amazon',
    price: 19.99,
    dims: '5 m recortable · blanco cálido + RGB · Wi-Fi app Tapo / Google Home / Alexa',
    note: 'Decisión 14/12/2026: sustituye a la ORMANÄS de IKEA (fuera de surtido en Madrid) ahorrando 15 €. Pegada detrás de la tele para luz indirecta cálida.',
    url: 'https://www.amazon.es/dp/B098FJ6LXB',
  },
  // Cocina: electrodomésticos comprados el 04/12/2026 en Electro Madrid 2021 (Master Cadena),
  // factura 10.704. Cambios y devoluciones hasta el 19/12/2026.
  {
    id: 'washer',
    name: 'Lavasecadora Haier HWD80B14939S8IB, 8/5 kg',
    seller: 'Master Cadena (comprado)',
    price: 540,
    dims: '59,5 × 85 × 53 cm · 1400 rpm · clase A · 73 dB al centrifugar',
    note: 'En el hueco junto a la ventana, ensanchado rebajando el antepecho a 62. Mide 85 y bajo la encimera hay 84: falta resolver la altura.',
    url: 'https://www.haier-europe.com/es_ES/lavadoras-secadoras/31019588/hwd80b14939s8-ib',
  },
  {
    id: 'fridge',
    name: 'Frigorífico combi Hyundai HCB18155NEI01, inox',
    seller: 'Master Cadena (comprado)',
    price: 390,
    dims: '54,5 × 181 × 60 cm · 253 L · No Frost · clase E',
    note: 'En la columna de la nevera (hueco de 56,5): 1 cm por lado y 7,5 libres encima.',
    url: 'https://comprasmartphone.com/frigorificos/hyundai-hcb18155nei01-combi-181-cm',
  },
  {
    id: 'microwave',
    name: 'Microondas integrable Hisense BIM320G41X, 20 L',
    seller: 'Master Cadena (comprado)',
    price: 160,
    dims: '59,5 × 38,8 × 34,4 cm con el marco · nicho mínimo 56 × 38 · 800 W, grill',
    note: 'En el módulo abierto sobre el fregadero (56 × 44,5 × 32), con un listón encima. Fondo muy justo: llevar el enchufe al mueble de al lado.',
    url: 'https://hisense.es/wp-content/uploads/2024/09/BIM320G41X-745350-3838782925153-Ficha.pdf',
  },
  {
    id: 'dishwasher',
    name: 'Lavavajillas Whirlpool WSFO 3O23 PF X, 45 cm, inox',
    seller: 'Master Cadena (comprado)',
    price: 490,
    dims: '45 × 85 × 59 cm (82 sin la tapa) · 10 servicios · libre instalación',
    note: 'En lugar del mueble de 45 junto al horno, sin la tapa de arriba.',
    url: 'https://www.mediamarkt.es/eu/product/_lavavajillas-libre-instalacin-wsfo-3o23-pf-x---94307925.html',
  },
];
// Dormitorio 2 (habitación para alquiler): armado completo y duradero.
PRODUCTS.push(
  {
    id: 'bed',
    name: 'Canapé abatible Pikolin Naturbox 2.0 Natural AP 135 × 190',
    seller: 'Pikolin (comprado)',
    price: 0,
    dims: '135 × 190 × 36 cm (30 cm útil interior) · madera color Natural (25 mm) · apertura frontal',
    note: 'Comprado el 14/12/2026. Deja ~18 cm libres a los pies en los 210 cm de la habitación y 7 cm de margen hasta el escritorio TROTTEN.',
    url: 'https://www.pikolin.com/',
  },
  {
    id: 'mattress',
    name: 'Colchón Pikolin Sella Cell (Confortcel® HR) 135 × 190',
    seller: 'Pikolin (comprado)',
    price: 0,
    dims: '135 × 190 × 25,5 cm · núcleo HR Confortcel® · firmeza alta · doble cara (altura total cama ~61,5 cm)',
    note: 'Comprado el 14/12/2026 junto al canapé Pikolin Naturbox 2.0 Natural.',
    url: 'https://www.pikolin.com/',
  },
  {
    id: 'rack',
    name: 'Armario alto PAX 75 × 60 × 236 blanco con 2 puertas espejo ÅHEIM (50 + 25) + interior KOMPLEMENT',
    seller: 'IKEA',
    price: 304,
    dims: '75 × 60 × 236 cm · fuera del descuelgue de la viga (deja 20 cm libres bajo la viga) · 2 puertas espejo continuas ÅHEIM 50×229 + 25×229 con bisagras y tiradores de canto BILLSBRO · barra 75 cm, 3 baldas y 1 cajón cerrado',
    note: 'Decisión definitiva (15/12/2026): estructura 75×58×236 blanca (904.582.35, 80 €) + puerta espejo ÅHEIM 50×229 con bisagras (s39281725, 80 €) + puerta espejo ÅHEIM 25×229 con bisagras (s69281719, 65 €) + tiradores de canto BILLSBRO blanco 120 mm (503.343.03, 8 €) + interior KOMPLEMENT 75×58: barra 75 cm (402.568.95, 6 €), 3× balda (902.779.61, 33 €) y cajón cerrado (102.463.32, 32 €). Todo el frente de 75 × 229 cm en espejo continuo sin marco disimula la asimetría 50/25 y multiplica la luz; deja libre el hueco de 20 cm bajo la viga.',
    url: 'https://www.ikea.com/es/es/p/aheim-puerta-con-bisagras-espejo-s39281725/',
  },
  {
    id: 'headboard2',
    name: 'Cabecero LJUSFJÄLLET 140, Knisa beige claro (con patas al suelo)',
    seller: 'IKEA',
    price: 159,
    dims: '145 cm ancho × 5 cm grosor × 114 cm alto · apoyado al suelo con patas · funda lavable',
    note: 'Decisión definitiva (15/12/2026; ref. s69610838). Acolchado, sin taladrar pared (sujeto por el canapé Pikolin Naturbox 135×190), deja 12 cm libres a los pies de la cama.',
    url: 'https://www.ikea.com/es/es/p/ljusfjallet-cabecero-incluye-pata-knisa-beige-claro-s69610838/',
  },
  {
    id: 'workdesk',
    name: 'Escritorio elevable eléctrico TROTTEN 120 × 70, efecto fresno / blanco',
    seller: 'IKEA',
    price: 179,
    dims: '120 × 70 cm · altura de 71 a 118 cm · hasta 50 kg',
    note: 'Precio comprobado 11/12/2026 (s39621881). Gran plus para alquilar a teletrabajadores.',
    url: 'https://www.ikea.com/es/es/p/trotten-escritorio-elevable-electrico-laminado-efecto-fresno-blanco-s39621881/',
  },
  {
    id: 'workchair',
    name: 'Silla ergonómica SIHOO Doro C300, blanco y gris',
    seller: 'Amazon',
    price: 309.99,
    dims: 'Malla · lumbar dinámico · reposacabezas · brazos regulables · base de aluminio',
    note: 'Precio actualizado el 11/12/2026 (bajó 70 €). Mantenida en el dormitorio 2 para ofrecer un puesto de teletrabajo de primer nivel.',
    url: 'https://www.amazon.es/dp/B0C3TNC785',
  },
  {
    id: 'desklamp',
    name: 'Flexo FORSÅ, blanco',
    seller: 'IKEA',
    price: 14.99,
    dims: '35 cm de alto · pie de Ø15 · pantalla de Ø12',
    note: 'En la esquina del fondo del escritorio. La luz general la da el plafón que ya hay en el techo.',
    url: 'https://www.ikea.com/es/es/p/forsa-lampara-flexo-trabajo-blanco-30439117/',
  },
);
// Dormitorio 1 (dormitorio principal, cama de 160 × 200), todo de IKEA.
PRODUCTS.push(
  {
    id: 'bed1-bed',
    name: 'Canapé abatible Pikolin Naturbox 2.0 Natural AP 150 × 190',
    seller: 'Pikolin (comprado)',
    price: 0,
    dims: '150 × 190 × 36 cm (30 cm útil interior) · madera color Natural (25 mm) · apertura frontal',
    note: 'Comprado el 14/12/2026. Al ser 150 × 190 (en vez de 160 × 200) gana +14 cm de paso a los pies (~74 cm libres con cabecero) y +8 cm de holgura por cada lado entre los enchufes; el acabado Natural hace juego con TONSTAD y BESTÅ roble.',
    url: 'https://www.pikolin.com/',
  },
  {
    id: 'bed1-mattress',
    name: 'Colchón Pikolin Sella Cell (Confortcel® HR) 150 × 190',
    seller: 'Pikolin (comprado)',
    price: 0,
    dims: '150 × 190 × 25,5 cm · núcleo HR Confortcel® · firmeza alta · doble cara (altura total cama ~61,5 cm)',
    note: 'Comprado el 14/12/2026 junto al canapé Pikolin Naturbox 2.0 Natural.',
    url: 'https://www.pikolin.com/',
  },
  {
    id: 'nightstand',
    name: 'Cómoda moderna BESTÅ / HEDEVIKEN 60 × 42 × 66 cm, 100 % chapa de roble natural (7 piezas IKEA)',
    seller: 'IKEA',
    price: 175,
    dims: '60 × 42 × 66,2 cm · estructura efecto roble (102.473.79, 25 €) + panel superior chapa roble (205.199.73, 30 €) + cajones efecto roble 15/25 cm (503.515.14 / 603.515.18, 25 €) + 2× riel presión (304.883.15, 20 €) + frentes HEDEVIKEN chapa de roble natural 26/38 cm (804.917.11 / 004.917.05, 75 €)',
    note: 'Combinación a medida de 7 piezas sueltas de IKEA (el enlace abre la estructura base 102.473.79; añade al carrito las 7 referencias de arriba). Toda en madera natural (chapa de roble mate sin nada blanco) a juego con el canapé Pikolin Naturbox 2.0 Natural y el escritorio TONSTAD (mucho más moderna que la melamina amarillenta de STORKLINTA). Sin tiradores (push-open), altura 66 cm bajo el enchufe, deja 41,5 cm libres ante el armario y guarda un portátil de 16".',
    url: 'https://www.ikea.com/es/es/p/besta-estructura-efecto-roble-tinte-blanco-10247379/',
  },
  {
    id: 'bed1desk',
    name: 'Escritorio TONSTAD 75 × 60 cm, chapa de roble cepillado',
    seller: 'IKEA',
    price: 159,
    dims: '75 × 60 × 75 cm · chapa de roble moderno mate · cajón integrado (40 cm fondo útil) · 64 cm espacio libre piernas',
    note: 'Decisión definitiva (14/12/2026; 6 uds en Vallecas, ref. 405.382.06). Sustituye al NORDKISA de bambú retro (agotado en Vallecas) por chapa de roble cepillado ultramoderna a juego con la tapa de la cómoda BESTÅ y la silla TONSTAD. Deja 12 cm a la cama (sin tapar enchufes) y 63 cm libres hasta la puerta del balcón.',
    url: 'https://www.ikea.com/es/es/p/tonstad-escritorio-chapa-roble-40538206/',
  },
  {
    id: 'bed1chair',
    name: 'Silla tapizada BERGMUND, efecto roble / Tibbleby beige claro (reutilizable en salón)',
    seller: 'IKEA',
    price: 85,
    dims: '52 × 59 × 95 cm · respaldo alto curvado con apoyo lumbar · asiento mullido · funda lavable · patas efecto roble',
    note: 'Decisión definitiva (15/12/2026; ref. s59640421). Sustituye a la TONSTAD (probada en tienda y demasiado dura): la BERGMUND es mucho más cómoda gracias a su asiento acolchado y respaldo alto con apoyo lumbar, cabe limpia entre las patas del escritorio TONSTAD de 75 cm (64 cm libres) y se reutiliza en el salón con invitados.',
    url: 'https://www.ikea.com/es/es/p/bergmund-silla-efecto-roble-tibbleby-beige-claro-s59640421/',
  },
  {
    id: 'dresser',
    name: 'Cómoda STORKLINTA, 3 cajones, efecto roble',
    seller: 'IKEA',
    price: 79,
    dims: '70 × 50 × 75 cm · cajones de 61 × 40 por dentro · 117 l',
    note: 'Solo en «Alternativa: escritorio y cómoda». Descartada el 06/12/2026: deja 27 cm ante el armario y queda 10 cm por encima del colchón. Valoración regular en IKEA (3,4 de 5).',
    url: 'https://www.ikea.com/es/es/p/storklinta-comoda-3-cajones-efecto-roble-70627531/',
    optional: true,
  },
  {
    id: 'wardrobedrawers',
    name: 'Cajonera LILLBERGET de 3 cajones, blanca (dentro del armario)',
    seller: 'IKEA',
    price: 69.99,
    dims: '70 × 43 × 68 cm · blanca · cabe holgada en el módulo de 82,5 × 52 cm sin rozar correderas',
    note: 'Decisión 14/12/2026: 11 uds en stock en Vallecas (ref. 806.304.77) y +10 cm más de capacidad frente a GODISHUS (49 €, agotada en Vallecas pero válida si haces envío desde Alcorcón).',
    url: 'https://www.ikea.com/es/es/p/lillberget-comoda-3-cajones-blanco-80630477/',
  },
  {
    id: 'walllamp',
    name: 'Aplique vertical NYMÅNE instalación fija, blanco mate (+ 2× bombilla LED SOLHETTA GU10 345 lm)',
    seller: 'IKEA',
    price: 23.97,
    qty: 2,
    dims: 'Ø7 × 34 cm alto × 10 cm fondo · luz indirecta arriba/abajo (up & down) · incluye 2× LED GU10 345 lm 2700K (205.840.96, 1,99 €/ud.) = ~690 lm por aplique',
    note: 'Decisión definitiva (14/12/2026; ref. 603.978.61). Cilindro arquitectónico blanco mate ultramoderno: deja 179 cm libres entre apliques sobre salidas a 186 cm (7 cm de margen a cada lado del cabecero LJUSFJÄLLET de 165 cm), da luz cálida abundante arriba y abajo sin deslumbrar tumbado y sirve para lectura nocturna.',
    url: 'https://www.ikea.com/es/es/p/nymane-aplique-pared-vertical-blanco-60397861/',
  },
  {
    id: 'projector',
    name: 'Proyector Anker Nebula P1i, 1080p (compra futura)',
    seller: 'Amazon',
    price: 289.99,
    dims: '18,3 × 20,4 × 22,8 cm · 380 lúmenes ANSI · altavoces 2 × 10 W',
    note: 'Pospuesto a compra futura (11/12/2026; bajó a 289,99 €). Se mantiene previsto en el 3D para comprobar la proyección de 85" sobre la pared de los pies.',
    url: 'https://www.amazon.es/dp/B0FPFLL4WN',
    optional: true,
  },
  {
    id: 'shelf',
    name: 'Estante de pared LACK 110 × 26, blanco (compra futura con proyector)',
    seller: 'IKEA',
    price: 14.99,
    dims: '110 × 26 × 5 cm · hasta 10 kg',
    note: 'Pospuesto junto al proyector (11/12/2026). Irá sobre el cabecero a 1,75 m.',
    url: 'https://www.ikea.com/es/es/p/lack-estante-pared-blanco-90282180/',
    optional: true,
  },
  {
    id: 'headboard',
    name: 'Cabecero LJUSFJÄLLET 160, Knisa beige claro',
    seller: 'IKEA',
    price: 179,
    dims: '165 cm de ancho · 5 cm de grosor · altura regulable desde 104 cm',
    note: 'Acolchado, con funda lavable. Alarga la cama 5 cm.',
    url: 'https://www.ikea.com/es/es/p/ljusfjallet-cabecero-incluye-pata-knisa-beige-claro-s09610841/',
  },
  // Balcón del dormitorio 1 (1,90 × 0,76 m, orientación ENE, sol de mañana): diseño completo sin obra.
  {
    id: 'balconydeck',
    name: 'Suelo exterior encajable madera de acacia 30 × 30 cm (22 losetas = 2 m²)',
    seller: 'Leroy Merlin',
    price: 69.99,
    dims: '22 losetas de 30 × 30 cm (1,98 m²) con base drenante clic · cubre los 1,44 m² sin obra',
    note: 'Decisión 14/12/2026: disponible todo el año (el IKEA UTLÄNGAN 79,98 € está agotado en Madrid en invierno). Tapa el gres antiguo en 10 min sin obra.',
    url: 'https://www.leroymerlin.es/productos/jardin-y-terraza/suelos-de-exterior/losetas-de-exterior/',
  },
  {
    id: 'balconytable',
    name: 'Mesa plegable de balcón TORPARÖ 50 × 35, blanco (colgada de barandilla)',
    seller: 'IKEA',
    price: 19,
    dims: '50 × 35 cm · ocupa 0 cm de suelo y se abate a 5 cm',
    note: 'Ideal para café de mañana o portátil en los 76 cm de fondo (27 uds en Vallecas); en el 3D se pliega al pulsarla.',
    url: 'https://www.ikea.com/es/es/p/torparo-mesa-terraza-blanco-40595720/',
  },
  {
    id: 'balconychairs',
    name: 'Silla plegable cómoda NÄMMARÖ (acacia) + cojín grueso KUDDARNA 44 × 44 × 7 cm beige grisáceo',
    seller: 'IKEA',
    price: 43,
    qty: 2,
    dims: '49 × 50 × 81 cm (silla 505.033.53, 35 €) + cojín exterior 7 cm (305.472.30, 8 €) · plegado plano',
    note: 'Decisión definitiva (14/12/2026; 9 sillas + 327 cojines en Vallecas). Sustituye a las TÄRNÖ duras: respaldo alto ergonómico de listones anchos, asiento de 44 cm con cojín mullido de 7 cm y estética moderna en acacia. Enfrentadas a lo largo de 1,90 m caben holgadas dentro de los 76 cm de fondo.',
    url: 'https://www.ikea.com/es/es/p/nammaro-silla-jardin-plegable-tinte-marron-claro-50503353/',
  },
  {
    id: 'balconyscreen',
    name: 'Cañizo natural de bambú pelado para barandilla (1 × 3 m)',
    seller: 'Leroy Merlin',
    price: 22,
    dims: '100 × 300 cm · fijación con bridas a la barandilla existente',
    note: 'Decisión 12/12/2026: sustituye la malla verde de obra por ocultación cálida natural a juego con la tarima.',
    url: 'https://www.leroymerlin.es/productos/jardin-y-terraza/ocultacion-y-cerramientos/canizos/',
  },
  {
    id: 'balconylight',
    name: 'Guirnalda solar SOLVINDEN LED exterior + 2 maceteros colgantes con aromáticas',
    seller: 'IKEA',
    price: 29.99,
    dims: 'Guirnalda LED solar 12 luces (9,99 €, sin enchufe) + 2 jardineras de barandilla (~20 €)',
    note: 'Decisión 12/12/2026: luz cálida de noche sin cableado y romero/lavanda resistentes al clima de Madrid.',
    url: 'https://www.ikea.com/es/es/p/solvinden-guirnalda-luminosa-led-12-luces-energia-solar-exterior-rojo-raya-80615170/',
  },
);
// Estancia de cada producto, para la lista de la compra.
const ROOM_OF = {
  'Dormitorio 1': [
    'bed1-bed',
    'bed1-mattress',
    'headboard',
    'nightstand',
    'bedshelf',
    'basket',
    'bed1desk',
    'bed1chair',
    'dresser',
    'wardrobedrawers',
    'walllamp',
    'projector',
    'shelf',
    'desk',
    'foldchair',
  ],
  Balcón: ['balconydeck', 'balconytable', 'balconychairs', 'balconyscreen', 'balconylight'],
  'Dormitorio 2': ['bed', 'mattress', 'headboard2', 'rack', 'workdesk', 'workchair', 'desklamp'],
  Cocina: ['washer', 'fridge', 'microwave', 'dishwasher'],
};
for (const p of PRODUCTS)
  p.room = Object.keys(ROOM_OF).find((room) => ROOM_OF[room].includes(p.id)) || 'Salón';
const euro = (n) =>
  n.toLocaleString('es-ES', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }) + ' €';
const lineTotal = (p) => p.price * (p.qty || 1);

// Disposiciones definitivas del salón (10/12/2026): IKEA SALTSJÖBADEN Blekinge blanco (699 €, 185 × 105,
// brazos de 13 cm → 161 cm útiles, asiento a 46 con muelles ensacados, cama king 161 × 198) + Voleró Ulisse
// Mediano Roble claro + banco baúl HOMCOM 61 L + silla plegable FRÖSVI + tele TCL 65Q6C de 65" (Google TV).
// Sin obra eléctrica; puerta de entrada libre (90°) en las cinco.
const LAYOUTS = [
  { id: 'va', name: 'A diario', note: 'Sofá cama IKEA SALTSJÖBADEN en Vittangi beige claro (185 × 105, 161 cm entre brazos, muelles ensacados y funda lavable) frente a la tele TCL 65Q6C de 65" colgada con mueble volado BESTÅ (180 × 22 × 38) de 2 puertas BJÖRKÖVIKEN roble y módulo central abierto (ventilación 100 % para router y mini-PC). Mesa Voleró Ulisse Mediano (110 × 60) baja a 40 cm (clicable); banco IKEA VALTORP beige/marrón (103 × 46 × 47) enrasado bajo la ventana; zapatero BISSA blanco mate. Paso de 69 cm frente al BESTÅ.' },
  { id: 'vacena', name: 'Comer viendo la tele', note: 'Mesa Ulisse Mediano subida a 64 cm (altura ideal para el asiento de 46 cm del SALTSJÖBADEN) y arrimada a 5 cm del sofá: dos cubiertos con la tele de 65" de frente y 76 cm de paso libre frente al BESTÅ.' },
  { id: 'vatv', name: 'Tele con invitados (5)', note: 'Cinco viendo la tele: tres sentados en los 161 cm del SALTSJÖBADEN y dos en el banco IKEA VALTORP (103 × 46 × 47 cm) orientado hacia la pantalla en el rincón de la ventana, fuera del giro de la puerta.' },
  { id: 'vainv', name: 'Comida con invitados (6–7)', note: 'Mesa Ulisse abierta (110 × 120) a 66 cm: tres en el sofá, dos en el banco VALTORP (47 cm, altura real de comedor) al norte y la silla tapizada TONSTAD del dormitorio 1 (o 2 plegables acolchadas FRÖSVI) al sur. Puerta de entrada libre (90°) y ~38 cm de paso frente al BESTÅ volado.' },
  { id: 'vabed', name: 'Invitados a dormir (161 × 198)', note: 'Cama king size de 161 × 198 cm con muelles ensacados desplegada hacia delante sin mover el sofá (fondo ~208 cm). Puerta de entrada libre (90°), ~39 cm de paso frente al BESTÅ volado (61 cm a nivel de pies), mesa bajada a 30 cm al norte y ropa de cama en el banco VALTORP o el cajón del sofá.' },
];
if (!state.livingSaltChosen) {
  state.livingLayout = 'va';
  state.livingSaltChosen = true;
}
if (!LAYOUTS.some((l) => l.id === state.livingLayout)) state.livingLayout = defaults.livingLayout;
const BED1_LAYOUTS = [
  {
    id: 'desknight',
    name: 'Escritorio TONSTAD, cómoda BESTÅ HEDEVIKEN roble y apliques AKTERSPRING',
    note: 'Todo en madera natural chapa de roble a juego con el canapé Pikolin Naturbox 2.0 Natural (150 × 190): escritorio TONSTAD (75 × 60) con silla tapizada TONSTAD beige (reutilizable en el salón) junto al balcón; cómoda sin tiradores BESTÅ / HEDEVIKEN 100 % chapa de roble (60 × 42 × 66, deja 41,5 cm ante el armario) junto al armario; apliques de globo Ø15 cm AKTERSPRING sin choque con el cabecero LJUSFJÄLLET; cajonera LILLBERGET dentro del armario.',
  },
  {
    id: 'desk',
    name: 'Alternativa: escritorio y cómoda',
    note: 'En vez de la mesita y la cajonera, una cómoda de 3 cajones junto a la cama, a la altura del escritorio. Quedan 27 cm entre la cómoda y las puertas del armario.',
  },
];
delete state.bed2Layout;
if (!BED1_LAYOUTS.some((l) => l.id === state.bed1Layout)) state.bed1Layout = defaults.bed1Layout;
// 05/12/2026: la distribución elegida pasa a ser la de una balda a cada lado; se aplica una vez
// aunque el navegador tuviera guardada otra.
// 06/12/2026: el comprador elige escritorio, mesita y cajonera en el armario; se aplica una vez
// aunque el navegador tuviera guardada otra distribución.
delete state.bed1DeskChosen;
if (!state.bed1NightChosen) {
  state.bed1Layout = 'desknight';
  state.bed1NightChosen = true;
}
if (!state.measured || typeof state.measured !== 'object') state.measured = {};
function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {}
}
state.scale = Math.max(95, Math.min(110, Number(state.scale) || 100));
state.walls = Math.max(0.15, Math.min(CEIL, Number(state.walls) || 1.05));
let mode = 'orbit',
  inside = false;
const EYE_HEIGHT = 1.74,
  BODY_RADIUS = 0.18;
let yaw = 0,
  pitch = 0,
  colliders = [],
  lastTime = 0,
  dragging = false,
  walkPaused = false;
const keys = new Set();
let audioContext = null;
const walker = new Walker({ eyeHeight: EYE_HEIGHT, onFootfall: playFootstep });
function unlockAudio() {
  if (!audioContext) audioContext = new (window.AudioContext || window.webkitAudioContext)();
  if (audioContext.state === 'suspended') audioContext.resume().catch(() => {});
}
function playFootstep({ foot, speed, x, z }) {
  if (!audioContext || audioContext.state !== 'running' || speed < 0.08) return;
  const time = audioContext.currentTime,
    ceramic = x > world(4.74, 0, 0).x && z > world(0, 0, 4.79).z;
  const length = 0.13,
    buffer = audioContext.createBuffer(
      1,
      Math.ceil(audioContext.sampleRate * length),
      audioContext.sampleRate,
    ),
    data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++)
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (data.length * 0.16));
  const source = audioContext.createBufferSource(),
    filter = audioContext.createBiquadFilter(),
    gain = audioContext.createGain(),
    pan = audioContext.createStereoPanner();
  source.buffer = buffer;
  filter.type = 'lowpass';
  filter.frequency.value = ceramic ? 2100 : 850;
  gain.gain.setValueAtTime(Math.min(0.16, speed * 0.11), time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + length);
  pan.pan.value = foot === 'left' ? -0.18 : 0.18;
  source.connect(filter).connect(gain).connect(pan).connect(audioContext.destination);
  source.start(time);
  source.stop(time + length);
  source.onended = () => {
    source.disconnect();
    filter.disconnect();
    gain.disconnect();
    pan.disconnect();
  };
  const thud = audioContext.createOscillator(),
    g = audioContext.createGain();
  thud.type = 'sine';
  thud.frequency.setValueAtTime(ceramic ? 140 : 95, time);
  thud.frequency.exponentialRampToValueAtTime(48, time + 0.09);
  g.gain.setValueAtTime(0.035 * Math.min(1, speed), time);
  g.gain.exponentialRampToValueAtTime(0.0001, time + 0.1);
  thud.connect(g).connect(audioContext.destination);
  thud.start(time);
  thud.stop(time + 0.11);
  thud.onended = () => {
    thud.disconnect();
    g.disconnect();
  };
}

// ───────────────────────────── Estancias y luz ─────────────────────────────
const daylight = { date: '2026-10-18', hour: 10, facade: 75 };
// Tono del panel del salón (regulable de 2200 a 4000 K según su ficha).
// Color de la luz según su temperatura en kelvin, interpolado entre tres referencias.
const LAMP_STOPS = [
  [2200, new THREE.Color(0xffc27a)],
  [2700, new THREE.Color(0xffe0b8)],
  [4000, new THREE.Color(0xf6f8ff)],
];
const lampColor = (kelvin) => {
  const i = kelvin <= 2700 ? 0 : 1,
    [k0, c0] = LAMP_STOPS[i],
    [k1, c1] = LAMP_STOPS[i + 1];
  return c0.clone().lerp(c1, Math.min(1, Math.max(0, (kelvin - k0) / (k1 - k0))));
};
let lampTone = 2700;
let skyLights = [],
  stripLights = [];
const rooms = [
  {
    id: 'bed1',
    name: 'Dormitorio 1',
    area: 10.05,
    x: 1.36,
    z: 1.8,
    info: '2,72 × 3,695 m medidos entre rodapiés, techo a 2,445. El armario empotrado (1,65 × 0,52) suma 0,86 m². Balcón de 1,90 × 0,76.',
    photo: '03',
  },
  {
    id: 'bed2',
    name: 'Dormitorio 2',
    area: 7.85,
    x: 3.875,
    z: 1.8,
    info: '2,10 × 3,74 m medidos, techo a 2,485. Junto a la pared de la puerta hay un descuelgue que deja 2,17 m y sale 19 cm.',
    photo: '15',
  },
  {
    id: 'kitchen',
    name: 'Cocina',
    area: 4.9,
    x: 5.72,
    z: 1.8,
    info: '1,40 × 3,65 m medidos, techo a 2,335. Frente al fregadero, un murete de 18 cm deja 59 cm de paso; en la entrada hay 80.',
    photo: '00',
  },
  {
    id: 'living',
    name: 'Salón y paso',
    area: 10.67,
    x: 3.0,
    z: 5.4,
    info: '2,69 × 3,39 m medidos, techo a 2,465, más el paso de 0,91–0,93 a cocina y baño. Único enchufe: la toma de la tele.',
    photo: '01',
  },
  {
    id: 'bath',
    name: 'Baño',
    area: 2.24,
    x: 4.93,
    z: 5.9,
    info: '0,96 × 2,33 m medidos de pared a pared. Un pilar de 14 × 27 cm entre el inodoro y la ducha; la puerta abre hacia el pasillo.',
    photo: '05',
  },
];

// ───────────────────────────── Escena, cámara y luces base ─────────────────────────────
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
} catch (e) {
  $('error').hidden = false;
  throw e;
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25));
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false;
// En móviles y tabletas (puntero táctil) se aligera la luz: sin las segundas luces de relleno y
// con mapas de sombra más pequeños. Muchos móviles admiten menos texturas a la vez y menos carga.
const LOW_POWER = matchMedia('(pointer: coarse)').matches;
// Las sombras suaves cuestan muchas lecturas por píxel y por luz; en móvil, sombras simples.
renderer.shadowMap.type = LOW_POWER ? THREE.BasicShadowMap : THREE.PCFSoftShadowMap;
renderer.setClearColor('#e9ece4');
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.96;
$('canvasHost').append(renderer.domElement);
renderer.domElement.setAttribute('aria-label', 'Modelo 3D interactivo del piso de Home Studio');
const scene = new THREE.Scene();
scene.background = new THREE.Color('#e9ece4');
const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 150);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.09;
controls.maxPolarAngle = Math.PI * 0.49;
controls.minDistance = 0.3;
controls.maxDistance = 32;
// Luz ambiente de entorno (una habitación blanca genérica, prefiltrada): da el rebote suave que
// tienen las fotos de interiores y reflejos discretos en tejidos y madera. Su intensidad sigue a la
// luz del día en updateDaylight.
{
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
}
const hemi = new THREE.HemisphereLight(0xd9e9ff, 0x8e8273, 0.12);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff4df, 2.0);
sun.position.set(-4, 12, -6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 50 });
sun.shadow.normalBias = 0.025;
sun.shadow.bias = -0.00015;
scene.add(sun);
const fill = new THREE.DirectionalLight(0xffffff, 0.45);
fill.position.set(8, 5, 7);
scene.add(fill);
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(200, 200),
  new THREE.MeshStandardMaterial({ color: 0xe9ece4, roughness: 1 }),
);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.24;
ground.receiveShadow = true;
scene.add(ground);
let model = new THREE.Group();
scene.add(model);
let mats = {},
  floorTex;

// ───────────────────────────── Materiales y piezas básicas ─────────────────────────────
function woodTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 2048;
  const ctx = c.getContext('2d');
  let seed = 41;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let x = 0; x < 1024; x += 128) {
    let offset = Math.floor(rnd() * 700);
    for (let y = -offset; y < 2048; y += 850) {
      const shade = rnd() * 27;
      ctx.fillStyle = `rgb(${143 + shade},${112 + shade},${79 + shade})`;
      ctx.fillRect(x, y, 128, 850);
      for (let j = 0; j < 240; j++) {
        const xx = x + rnd() * 128;
        ctx.strokeStyle = `rgba(${rnd() > 0.5 ? '64,43,28' : '233,212,179'},${rnd() * 0.19})`;
        ctx.lineWidth = 0.4 + rnd() * 1.2;
        ctx.beginPath();
        ctx.moveTo(xx, y);
        ctx.bezierCurveTo(xx + 7, y + 250, xx - 9, y + 530, xx + 2, y + 850);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(49,35,24,.32)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x, y, 128, 850);
    }
  }
  const tx = bakeTexture(c);
  tx.colorSpace = THREE.SRGBColorSpace;
  tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
  tx.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return tx;
}
function plasterTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d'),
    im = ctx.createImageData(128, 128);
  let seed = 9;
  for (let i = 0; i < im.data.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    let v = 180 + (seed % 45);
    im.data.set([v, v, v, 255], i);
  }
  ctx.putImageData(im, 0, 0);
  const t = bakeTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(5, 5);
  return t;
}
const plaster = plasterTexture();
const textureLoader = new THREE.TextureLoader();
function loadSurface(name, color = false) {
  const tx = textureLoader.load(`assets/materials/wood-${name}.jpg`);
  tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
  if (color) tx.colorSpace = THREE.SRGBColorSpace;
  tx.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return tx;
}
floorTex = loadSurface('color', true);
const floorNormal = loadSurface('normal'),
  floorRough = loadSurface('rough');
function material(color, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...extra });
}
function box(x, y, z, w, h, d, mat = mats.wall, parent = model) {
  const m = new THREE.Mesh(
    [mats.white, mats.cabinet, mats.oak].includes(mat) && Math.min(w, h, d) > 0.06
      ? new RoundedBoxGeometry(w, h, d, 2, 0.008)
      : new THREE.BoxGeometry(w, h, d),
    mat,
  );
  m.position.set(x, y, z);
  m.castShadow = mat !== mats.glass;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
function cylinder(x, y, z, r, h, mat, parent = model) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 32), mat);
  m.position.set(x, y, z);
  m.castShadow = mat !== mats.glass;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
function floorRect(x, z, w, d, mat = mats.floor) {
  const m = box(x + w / 2, -0.07, z + d / 2, w, 0.14, d, mat);
  if (mat === mats.floor) {
    const uv = m.geometry.attributes.uv,
      pos = m.geometry.attributes.position;
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, (pos.getX(i) + x + w / 2) / 1.44, (pos.getZ(i) + z + d / 2) / 3.0);
    uv.needsUpdate = true;
  }
}
// Walls follow inside faces; openings are distances along each segment in metres.
function wall(x1, z1, x2, z2, openings = [], thickness = 0.14) {
  let len = Math.hypot(x2 - x1, z2 - z1),
    dx = (x2 - x1) / len,
    dz = (z2 - z1) / len,
    H = inside ? CEIL : state.walls;
  function part(a, b, bottom, top, mat = mats.wall, th = thickness) {
    if (b <= a || top <= bottom) return;
    const m = box(
      x1 + (dx * (a + b)) / 2,
      (bottom + top) / 2,
      z1 + (dz * (a + b)) / 2,
      b - a,
      top - bottom,
      th,
      mat,
    );
    m.rotation.y = -Math.atan2(dz, dx);
  }
  let cursor = 0;
  for (const o of openings.sort((a, b) => a.a - b.a)) {
    part(cursor, o.a, 0, H);
    const sill = o.type === 'window' ? (o.sill ?? 0.88) : 0,
      head = o.type === 'window' ? (o.head ?? 2.18) : (o.head ?? 2.1);
    part(o.a, o.b, 0, Math.min(sill, H));
    part(o.a, o.b, head, H);
    if (o.type === 'window' && H > sill) {
      part(o.a, o.b, sill, Math.min(head, H), mats.glass, 0.035);
      part(o.a, o.b, sill, Math.min(sill + 0.055, H), mats.white, 0.1);
      part(o.a, o.b, head - 0.055, Math.min(head, H), mats.white, 0.1);
      for (const v of [o.a, (o.a + o.b) / 2, o.b])
        part(v - 0.025, v + 0.025, sill, Math.min(head, H), mats.white, 0.07);
    } else if (o.type === 'balcony' && H > 0.1) {
      // Solo el marco: las hojas de cristal las pone addBalconyDoor, porque una se abre.
      for (const v of [o.a, o.b]) part(v - 0.025, v + 0.025, 0, Math.min(head, H), mats.white, 0.08);
    }
    if (o.type === 'door') {
      for (const v of [o.a - 0.035, o.b + 0.035])
        part(v - 0.025, v + 0.025, 0, Math.min(2.13, H), mats.white, thickness + 0.045);
      part(o.a - 0.06, o.b + 0.06, 2.1, Math.min(2.17, H), mats.white, thickness + 0.045);
    }
    cursor = o.b;
  }
  part(cursor, len, 0, H);
  // Skirting board is interrupted at doorways, and matches the cutaway height.
  let skips = openings.filter((o) => o.type !== 'window'),
    c = 0;
  for (const o of skips) {
    part(c, o.a, 0, Math.min(0.075, H), mats.white, thickness + 0.025);
    c = o.b;
  }
  part(c, len, 0, Math.min(0.075, H), mats.white, thickness + 0.025);
}

// ───────────────────────────── Construcción del piso ─────────────────────────────
// Se reconstruye entero en cada cambio (corte, escala, acabados, muebles, modo).
function build() {
  interactives = [];
  // La base de la maqueta está a ras del piso: en el recorrido taparía la calle, que queda 5,8 m
  // más abajo, así que se oculta cuando se dibuja el exterior.
  ground.visible = !(inside && exterior);
  skyLights = [];
  for (const child of [...model.children]) {
    child.traverse((o) => {
      if (o.isReflector) o.dispose();
      if (o.geometry) o.geometry.dispose();
    });
    model.remove(child);
  }
  for (const m of Object.values(mats)) m.dispose();
  const colors = {
    existing: ['#f7f5ef', '#aa9d8a'],
    warm: ['#efe5d1', '#c9ac81'],
    sage: ['#dce4d4', '#9caa93'],
  }[state.palette] || ['#f7f5ef', '#aa9d8a'];
  mats = {
    wall: material(colors[0], { bumpMap: plaster, bumpScale: 0.002, roughness: 0.94 }),
    floor: material('#ffffff', {
      map: floorTex,
      normalMap: floorNormal,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughnessMap: floorRough,
      roughness: 1.0,
    }),
    white: material('#f8f6ef', { roughness: 0.35 }),
    cabinet: material(colors[1], { roughness: 0.44 }),
    oak: material('#bc9864'),
    dark: material('#353b36'),
    glass: material('#b4d1d1', { transparent: true, opacity: 0.32, roughness: 0.13, depthWrite: false }),
    tile: material('#b7aaa0'),
    green: material('#829477'),
    linen: material('#e6d9c5'),
    metal: material('#888e88', { metalness: 0.8, roughness: 0.25 }),
  };
  // El suelo real es un laminado de roble claro miel (fotos del 02/12/2026); la textura sola sale
  // bastante más oscura en pantalla, así que se aclara.
  mats.floor.color.setRGB(1.38, 1.3, 1.2);
  const s = state.scale / 100;
  model.scale.set(s, 1, s);
  model.position.set(-3.19 * s, 0, -3.62 * s);
  // Geometría medida por el comprador el 02/12/2026, entre
  // rodapiés. x = 0 es la pared izquierda del dormitorio 1 y z = 0 la fachada de los dormitorios.
  // Los grosores de los tabiques salen de encajar las estancias (unos 10 cm); los de fachada son
  // supuestos.
  floorRect(0, 0, 2.72, 3.695);
  floorRect(2.825, 0, 2.1, 3.74);
  floorRect(5.02, 0, 1.4, 3.74);
  floorRect(0, 3.695, 1.65, 0.52);
  floorRect(1.655, 3.84, 2.69, 3.39);
  floorRect(4.345, 3.84, 1.665, 0.93);
  floorRect(4.45, 4.87, 0.96, 2.33);
  floorRect(0.73, -0.9, 1.9, 0.76, mats.tile);
  wall(
    -0.12,
    -0.12,
    6.54,
    -0.12,
    [
      { a: 1.38, b: 2.22, type: 'balcony', head: 1.87 },
      { a: 3.585, b: 4.54, type: 'window', sill: 0.895, head: 1.825 },
      { a: 5.735, b: 6.365, type: 'window', sill: 0.92, head: 1.845 },
    ],
    0.24,
  );
  wall(-0.12, 0, -0.12, 4.36, [], 0.24);
  wall(6.54, 0, 6.54, 3.84, [], 0.24);
  wall(2.7725, 0, 2.7725, 3.74, [], 0.105);
  wall(4.9725, 0, 4.9725, 3.74, [], 0.095);
  // Pared de las puertas: tramo del dormitorio 1 (con el armario empotrado) y tramo del resto.
  wall(
    0,
    3.7675,
    2.72,
    3.7675,
    [
      { a: 0, b: 1.65, type: 'wardrobe' },
      { a: 2.03, b: 2.665, type: 'door' },
    ],
    0.145,
  );
  wall(
    2.72,
    3.79,
    6.54,
    3.79,
    [
      { a: 0.175, b: 0.915, type: 'door' },
      { a: 2.37, b: 3.1, type: 'door' },
    ],
    0.1,
  );
  // Fondo y costado del armario empotrado; el costado es además el saliente de 9,5 cm que la
  // pared del salón hace antes de la puerta del dormitorio 1.
  wall(-0.12, 4.285, 1.75, 4.285);
  wall(1.7, 3.84, 1.7, 4.285, [], 0.1);
  wall(1.585, 4.215, 1.585, 7.47);
  // Baño: tabique con el salón, pared de la puerta (abre al pasillo), pared del lavabo y final
  // del pasillo.
  wall(4.3975, 4.77, 4.3975, 7.23, [], 0.105);
  wall(4.345, 4.82, 6.15, 4.82, [{ a: 0.255, b: 0.895, type: 'door' }], 0.1);
  wall(5.48, 4.87, 5.48, 7.47);
  wall(6.08, 3.84, 6.08, 4.87);
  wall(
    1.515,
    7.35,
    5.55,
    7.35,
    [
      { a: 0.855, b: 1.695, type: 'door' },
      { a: 2.035, b: 2.66, type: 'window', sill: 0.875, head: 1.795 },
      { a: 3.4, b: 3.825, type: 'window', sill: 1.49, head: 2.01 },
    ],
    0.24,
  );
  {
    const H = inside ? CEIL : state.walls,
      full = (x0, z0, x1, z1, h = H) =>
        h > 0.05 && box((x0 + x1) / 2, Math.min(h, H) / 2, (z0 + z1) / 2, x1 - x0, Math.min(h, H), z1 - z0);
    // Cocina, pared de enfrente de la encimera: sale 18 cm a lo largo de 1,07. Los primeros 24 cm,
    // viniendo de la puerta, son un machón hasta el techo que tapa el hueco desde la entrada; luego,
    // hasta el pilar del rincón, murete de 84 con el contador del agua dentro y hueco de 83 × 150
    // encima (fotos 02/12/2026). El pilar sale 27.
    full(5.02, 0.26, 5.2, 1.09, 0.84);
    full(5.02, 1.09, 5.2, 1.33);
    full(5.02, 0, 5.29, 0.26);
    // Antepecho bajo la ventana de la cocina: sale 9 cm y hace repisa a la altura del alféizar.
    // Bajo la encimera se rebaja a 7 para que el hueco de la lavadora mida 62 (decisión del
    // 05/12/2026; en la realidad se estrecha al fondo y hay que quitar más allí).
    full(5.29, 0, 5.79, 0.09, 0.89);
    full(5.79, 0, 6.42, 0.07, 0.84);
    box(6.105, 0.865, 0.08, 0.63, 0.05, 0.02);
    // Baño: pilar entre el inodoro y la ducha, 14 × 27 cm, hasta el techo.
    full(5.27, 6.27, 5.41, 6.54);
    if (inside) {
      // Falso techo de la cocina (2,335) y descuelgue del dormitorio 2 junto a la puerta
      // (queda a 2,17 y sale 19 cm).
      box(5.72, (2.335 + CEIL) / 2, 1.87, 1.4, CEIL - 2.335, 3.74);
      box(3.875, (2.17 + CEIL) / 2, 3.645, 2.1, CEIL - 2.17, 0.19);
    }
  }
  // Balcony rail, the built-in wardrobe and kitchen evidenced by the photographs.
  // Balcón medido el 05/12/2026: 1,90 × 0,76 y barandilla de ≈1 m. Se supone centrado en la puerta.
  // La malla verde de obra solo se muestra con el piso vacío; amueblado se sustituye por cañizo natural.
  if (!state.furniture) box(1.68, 0.5, -0.9, 1.86, 1.0, 0.035, mats.green);
  for (const x of [0.75, 2.61]) box(x, 0.5, -0.52, 0.035, 1.0, 0.76, mats.metal);
  box(1.68, 1.0, -0.9, 1.9, 0.035, 0.045, mats.metal);
  for (let x = 0.79; x < 2.6; x += 0.13) box(x, 0.5, -0.9, 0.016, 0.96, 0.016, mats.metal);
  // Cocina existente, medida el 02/12/2026. Desde el antepecho de la ventana (z = 0,09): hueco de
  // lavadora de 60 (se estrecha a 58 al fondo), mueble de fregadero de 60, mueble de 45 (sitio del
  // lavavajillas), horno de 59,5, cajonera de 60 y columna de la nevera (hueco de 56,5 entre dos
  // tableros de 2); quedan 20 cm hasta la pared de la puerta. Muebles altos alineados con los
  // bajos, a 61 cm de la encimera.
  {
    // Acabados de las fotos: frentes gris verdoso con marco (tipo shaker) y tirador de barra,
    // encimera de roble rústico y frente de azulejo grande imitación mármol.
    const kitchen = material('#a9aca3', { roughness: 0.5 }),
      recess = material('#9fa299', { roughness: 0.55 }),
      steel = material('#c9ccce', { metalness: 0.7, roughness: 0.3 }),
      base = (z0, z1) => box(6.12, 0.44, (z0 + z1) / 2, 0.6, 0.76, z1 - z0 - 0.004, kitchen),
      // Frente con panel rehundido; `x` es la cara vista (5,812 abajo, 6,062 en los muebles altos).
      front = (z0, z1, y0, y1, x = 5.812) => {
        box(x, (y0 + y1) / 2, (z0 + z1) / 2, 0.018, y1 - y0 - 0.006, z1 - z0 - 0.006, kitchen);
        if (y1 - y0 > 0.25)
          box(x - 0.0085, (y0 + y1) / 2, (z0 + z1) / 2, 0.003, y1 - y0 - 0.13, z1 - z0 - 0.13, recess);
      },
      bar = (y, z, vertical, x = 5.785) => {
        box(x, y, z, 0.012, vertical ? 0.16 : 0.012, vertical ? 0.012 : 0.2, steel);
      };
    if (!mats.worktop) {
      // Roble rústico claro: veta a lo largo de la encimera, con algunas manchas y nudos oscuros.
      const w = document.createElement('canvas');
      w.width = 128;
      w.height = 512;
      const k = w.getContext('2d');
      k.fillStyle = '#d7b07c';
      k.fillRect(0, 0, 128, 512);
      let seed = 11;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 260; i++) {
        const x = rnd() * 128,
          y = rnd() * 512,
          len = 40 + rnd() * 160,
          dark = rnd() < 0.5;
        k.strokeStyle = dark
          ? `rgba(120,84,48,${0.05 + rnd() * 0.12})`
          : `rgba(240,214,170,${0.05 + rnd() * 0.12})`;
        k.lineWidth = 0.6 + rnd() * 1.6;
        k.beginPath();
        k.moveTo(x, y);
        k.bezierCurveTo(
          x + rnd() * 4 - 2,
          y + len / 3,
          x + rnd() * 4 - 2,
          y + (2 * len) / 3,
          x + rnd() * 3 - 1.5,
          y + len,
        );
        k.stroke();
      }
      for (let i = 0; i < 9; i++) {
        const x = rnd() * 128,
          y = rnd() * 512,
          blot = k.createRadialGradient(x, y, 0, x, y, 5 + rnd() * 9);
        blot.addColorStop(0, 'rgba(84,58,36,0.5)');
        blot.addColorStop(1, 'rgba(84,58,36,0)');
        k.fillStyle = blot;
        k.fillRect(x - 16, y - 30, 32, 60);
      }
      const wood = bakeTexture(w);
      wood.colorSpace = THREE.SRGBColorSpace;
      mats.worktop = new THREE.MeshStandardMaterial({ map: wood, roughness: 0.55 });
      const c = document.createElement('canvas');
      c.width = c.height = 256;
      const g = c.getContext('2d');
      g.fillStyle = '#e9e7e3';
      g.fillRect(0, 0, 256, 256);
      g.strokeStyle = 'rgba(120,120,125,0.35)';
      for (let i = 0; i < 7; i++) {
        g.lineWidth = 0.6 + (i % 3) * 0.7;
        g.beginPath();
        g.moveTo(-20 + i * 37, 0);
        g.bezierCurveTo(40 + i * 30, 70, i * 45 - 60, 160, 30 + i * 41, 256);
        g.stroke();
      }
      g.strokeStyle = 'rgba(150,150,150,0.5)';
      g.lineWidth = 1;
      g.strokeRect(0.5, 0.5, 255, 255);
      const marble = bakeTexture(c);
      marble.wrapS = marble.wrapT = THREE.RepeatWrapping;
      marble.repeat.set(2.4, 1);
      marble.colorSpace = THREE.SRGBColorSpace;
      mats.marble = new THREE.MeshStandardMaterial({ map: marble, roughness: 0.25 });
    }
    const Z = [0.09, 0.69, 1.29, 1.74, 2.335, 2.935],
      oven = (Z[3] + Z[4]) / 2;
    // Zócalo retranqueado bajo los muebles (no bajo los huecos de lavadora y lavavajillas).
    box(6.14, 0.03, (Z[1] + Z[2]) / 2, 0.5, 0.06, Z[2] - Z[1], kitchen);
    box(6.14, 0.03, (Z[3] + Z[5]) / 2, 0.5, 0.06, Z[5] - Z[3], kitchen);
    base(Z[1], Z[2]);
    front(Z[1], 0.99, 0.06, 0.82);
    front(0.99, Z[2], 0.06, 0.82);
    bar(0.6, 0.94, true);
    bar(0.6, 1.04, true);
    // El mueble de 45 junto al horno se quita: ahí va el lavavajillas (decor.mjs).
    base(Z[3], Z[4]);
    // Horno: panel de mandos, puerta de cristal oscuro con tirador y rejilla inferior.
    box(5.812, 0.75, oven, 0.018, 0.1, 0.589, mats.dark);
    for (const dz of [-0.2, -0.13, 0.13, 0.2])
      cylinder(5.798, 0.75, oven + dz, 0.018, 0.02, mats.metal).rotation.z = Math.PI / 2;
    box(5.812, 0.42, oven, 0.018, 0.52, 0.589, mats.dark);
    box(5.785, 0.66, oven, 0.014, 0.014, 0.48, mats.metal);
    box(5.812, 0.11, oven, 0.018, 0.08, 0.589, mats.metal);
    base(Z[4], Z[5]);
    [0.06, 0.25, 0.44, 0.63].forEach((y) => {
      front(Z[4], Z[5], y, y + 0.19);
      bar(y + 0.13, (Z[4] + Z[5]) / 2, false);
    });
    // Columna de la nevera: dos tableros blancos hasta el mueble alto; el hueco mide 56,5.
    for (const z of [2.945, 3.53]) box(6.12, 0.9425, z, 0.6, 1.885, 0.02, mats.white);
    // Encimera de roble rústico desde el antepecho de la ventana, fregadero de un seno con
    // escurridor (hacia el horno) y grifo alto, y placa sobre el horno.
    box(6.11, 0.86, (Z[0] + Z[5]) / 2, 0.63, 0.04, Z[5] - Z[0], mats.worktop);
    box(6.09, 0.883, 1.18, 0.44, 0.006, 0.62, steel);
    box(6.09, 0.887, 1.03, 0.34, 0.004, 0.27, material('#8e9296', { metalness: 0.6, roughness: 0.45 }));
    for (let i = 0; i < 6; i++) box(6.09, 0.888, 1.26 + i * 0.04, 0.3, 0.004, 0.008, material('#aeb2b5'));
    cylinder(6.31, 1.02, 1.2, 0.012, 0.28, steel);
    box(6.23, 1.16, 1.2, 0.17, 0.02, 0.02, steel);
    box(6.08, 0.883, oven, 0.51, 0.008, 0.58, mats.dark);
    // Muebles altos, de la ventana hacia la puerta: módulo abierto para el microondas (56 × 44,5
    // × 32 por dentro, con enchufe), mueble de 45, el de la campana, el del calentador y el de
    // encima de la nevera.
    if (inside || state.walls > 1.45) {
      const up = (z0, z1, y0, y1) =>
        box(6.25, (y0 + y1) / 2, (z0 + z1) / 2, 0.34, y1 - y0, z1 - z0 - 0.004, kitchen);
      for (const z of [Z[1] + 0.01, Z[2] - 0.01]) box(6.25, 1.845, z, 0.34, 0.71, 0.02, mats.white);
      for (const y of [1.5, 1.965, 2.19]) box(6.25, y, 0.99, 0.34, 0.02, 0.56, mats.white);
      box(6.408, 1.845, 0.99, 0.008, 0.71, 0.56, mats.white);
      up(Z[2], Z[3], 1.49, 2.2);
      front(Z[2], Z[3], 1.49, 2.2, 6.062);
      bar(1.62, Z[3] - 0.06, true, 6.035);
      up(Z[3], Z[4], 1.72, 2.2);
      front(Z[3], Z[4], 1.72, 2.2, 6.062);
      up(Z[4], Z[5], 1.49, 2.2);
      front(Z[4], Z[5], 1.49, 2.2, 6.062);
      bar(1.62, Z[4] + 0.06, true, 6.035);
      box(6.12, 2.045, 3.2375, 0.6, 0.31, 0.605, kitchen);
      front(2.935, 3.54, 1.9, 2.19, 5.812);
    }
  }
  // Baño medido el 02/12/2026 (0,96 × 2,33 de pared a pared), visto desde la puerta: mueble de
  // lavabo de 61 a 37 cm de la pared de la puerta, con espejo redondo, inodoro a continuación,
  // pilar y ducha de 66 cm al fondo con mampara. Las piezas se dibujan en las coordenadas del
  // modelo anterior y se corren al final a su sitio medido.
  const bathFrom = model.children.length;
  box(5.18, 0.045, 6.855, 0.94, 0.09, 0.66, mats.white);
  box(5.18, 1.0, 6.525, 0.94, 1.95, 0.025, mats.glass);
  box(5.18, 1.99, 6.525, 0.96, 0.035, 0.035, mats.metal);
  box(5.44, 0.5, 5.53, 0.4, 0.76, 0.57, mats.oak);
  // Encimera de cerámica con el seno hundido: cuatro bordes alrededor del hueco (26 × 34 cm) y
  // el fondo 6 cm más abajo. Grifo cromado en el borde de la pared, con el caño hacia el seno.
  const tap = material('#d3d6d8', { roughness: 0.22 });
  box(5.2375, 0.91, 5.53, 0.065, 0.08, 0.6, mats.white);
  box(5.5825, 0.91, 5.53, 0.105, 0.08, 0.6, mats.white);
  box(5.4, 0.91, 5.295, 0.26, 0.08, 0.13, mats.white);
  box(5.4, 0.91, 5.765, 0.26, 0.08, 0.13, mats.white);
  box(5.4, 0.885, 5.53, 0.26, 0.01, 0.34, mats.white);
  cylinder(5.4, 0.892, 5.53, 0.02, 0.004, tap);
  cylinder(5.585, 1.02, 5.53, 0.016, 0.14, tap);
  box(5.53, 1.08, 5.53, 0.13, 0.02, 0.024, tap);
  box(5.585, 1.1, 5.53, 0.02, 0.012, 0.06, tap);
  const mirror = new Reflector(new THREE.CircleGeometry(0.27, 64), {
    textureWidth: 512,
    textureHeight: 512,
    color: 0xd8dcda,
    clipBias: 0.003,
    multisample: 0,
  });
  mirror.position.set(5.634, 1.55, 5.53);
  mirror.rotation.y = -Math.PI / 2;
  const renderReflection = mirror.onBeforeRender;
  mirror.onBeforeRender = function (...args) {
    const worldPos = this.getWorldPosition(new THREE.Vector3());
    if (args[2].position.distanceTo(worldPos) < 2.5) renderReflection.apply(this, args);
  };
  model.add(mirror);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.279, 0.012, 8, 64), mats.white);
  rim.position.copy(mirror.position);
  rim.rotation.copy(mirror.rotation);
  model.add(rim);
  // Inodoro de tanque bajo: cisterna contra la pared este y taza alargada hacia el paso
  // (64 cm de fondo desde la pared). La taza es media esfera hacia abajo, cerrada por el
  // asiento y la tapa; el pie baja recto hasta el suelo.
  const bowl = new THREE.Mesh(
    new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
    mats.white,
  );
  bowl.position.set(5.2, 0.4, 6.045);
  bowl.scale.set(0.2, 0.3, 0.17);
  model.add(bowl);
  box(5.36, 0.19, 6.045, 0.48, 0.38, 0.2, mats.white);
  cylinder(5.2, 0.411, 6.045, 0.172, 0.022, mats.white).scale.x = 1.18;
  cylinder(5.2, 0.431, 6.045, 0.166, 0.018, mats.white).scale.x = 1.18;
  box(5.52, 0.6, 6.045, 0.2, 0.4, 0.37, mats.white);
  box(5.515, 0.81, 6.045, 0.22, 0.02, 0.39, mats.white);
  cylinder(5.52, 0.823, 6.045, 0.022, 0.006, tap);
  for (const piece of model.children.slice(bathFrom)) {
    piece.position.x -= 0.25;
    piece.position.z += 0.015;
  }
  if (state.furniture)
    furnish(model, mats, { living: state.livingLayout, bed1: state.bed1Layout }, registerInteractive);
  addDetails();
  addDaylight();
  updateDaylight();
  renderer.shadowMap.needsUpdate = true;
  model.updateMatrixWorld(true);
  colliders = [];
  const cut = inside ? Infinity : state.walls;
  model.traverse((o) => {
    if (!o.isMesh) return;
    const b = new THREE.Box3().setFromObject(o);
    // En maqueta, lo que queda entero por encima del corte (cuadros, barras, espejo,
    // lamas del separador) flotaría sobre muros recortados: se oculta.
    if (b.min.y >= cut - 0.02 || (o.userData.ceilingHung && cut < 2.3)) o.visible = false;
    if (o.isReflector || o.userData.nonSolid) return;
    if (b.max.y > 0.22 && b.min.y < 1.85) colliders.push(b);
  });
  updateClosedDoors();
  if (inside) unstickWalker();
  $('walls').disabled = inside;
  $('scale').disabled = inside;
  $('calibrate').disabled = inside;
  $('area').textContent = (BASE_AREA * s * s).toFixed(2);
  $('scaleValue').textContent = `${Number(state.scale).toFixed(1)}%`;
  $('wallValue').textContent =
    state.walls >= CEIL ? 'Altura completa' : `corte a ${state.walls.toFixed(2)} m`;
  $('viewStatus').textContent =
    `${inside ? 'Primera persona · ojos 1,74 m' : mode === 'top' ? 'Planta' : 'Vista 3D'} · ${state.scale === 100 ? 'medidas del piso' : 'escala ajustada'}`;
  updateRoomInfo();
  persist();
}

// ───────────────────────────── Piezas que se abren ─────────────────────────────
// Puertas, hojas de armario, frentes abatibles y la tele: se pulsan para abrir o cerrar.
// Cada pieza es `{ id, kind, object, ... }`; `openState` recuerda si está abierta entre
// reconstrucciones y `value` (0 cerrada … 1 abierta) se anima hacia ese estado.
//  · 'hinge': gira `object` en vertical hasta `open` radianes (puertas de paso).
//  · 'tilt': bascula `object` hasta `open` radianes (frentes abatibles).
//  · 'slide': desplaza `object` `distance` metros en el eje `axis` (hojas correderas).
//  · 'custom': llama a `apply(value)`.
// Las puertas interiores empiezan abiertas, para poder recorrer la casa; lo demás, cerrado.
const openState = {},
  shade = {};
let interactives = [],
  closedDoors = [];
const isOpen = (spec) => Boolean(openState[spec.id] ?? spec.startsOpen);
// Cortinas y estores tienen posiciones intermedias (`levels`): su estado es un número de 0 a 1.
const targetOf = (spec) =>
  typeof openState[spec.id] === 'number' ? openState[spec.id] : isOpen(spec) ? 1 : 0;
function applyInteractive(spec) {
  const v = spec.value;
  if (spec.kind === 'hinge') spec.object.rotation.y = spec.open * v;
  else if (spec.kind === 'tilt') spec.object.rotation[spec.axis || 'x'] = spec.open * v;
  else if (spec.kind === 'slide') spec.object.position[spec.axis] = spec.distance * v;
  else spec.apply(v);
  // Cortinas y estores: cuánto tapan la luz de su estancia (0 nada … 1 todo).
  if (spec.shade) shade[spec.id] = [spec.shade, v * (spec.blocks ?? 0.92)];
}
function registerInteractive(spec) {
  spec.value = targetOf(spec);
  spec.object.userData.toggleId = spec.id;
  applyInteractive(spec);
  interactives.push(spec);
}
// Una puerta cerrada corta el paso: su hueco cuenta como obstáculo mientras no se abra.
function updateClosedDoors() {
  closedDoors = interactives
    .filter((spec) => (spec.doorway && (spec.exit || !isOpen(spec))) || (spec.obstacle && isOpen(spec)))
    .map((spec) => {
      // `obstacle` puede ser una función: recibe cómo quedará cada pieza (no por dónde va la
      // animación) y devuelve el rectángulo que ocupa.
      const [x0, z0, x1, z1] =
        spec.doorway ||
        (typeof spec.obstacle === 'function'
          ? spec.obstacle((id) => isOpen(interactives.find((x) => x.id === id) || { id }))
          : spec.obstacle);
      return new THREE.Box3(world(x0, 0, z0), world(x1, 2, z1));
    });
}
function toggleInteractive(id) {
  const spec = interactives.find((x) => x.id === id);
  if (!spec) return;
  if (spec.dimmer) {
    // Luz regulable: al pulsarla solo se apaga o vuelve a la intensidad que tenía; la intensidad
    // se elige con su deslizador en «Luces de la casa».
    const now = targetOf(spec);
    if (now > 0.001) spec.dimmer = now;
    openState[id] = now > 0.001 ? 0 : spec.dimmer === true ? 1 : spec.dimmer;
  } else if (spec.levels) {
    // Cada pulsación pasa a la posición siguiente: abierto → a medias → cerrado → abierto.
    // Desde una posición intermedia cualquiera (un regulador) sube a la siguiente; al final, a 0.
    openState[id] = spec.levels.find((level) => level > targetOf(spec) + 0.001) ?? spec.levels[0];
  } else openState[id] = !isOpen(spec);
  // Hojas correderas del mismo armario: al abrir una se cierra la otra, porque se solapan.
  if (openState[id] && spec.exclusive)
    for (const other of interactives)
      if (other !== spec && other.exclusive === spec.exclusive) openState[other.id] = false;
  updateClosedDoors();
  syncLampControls();
}
function animateInteractives(dt) {
  let moving = false;
  for (const spec of interactives) {
    const target = targetOf(spec);
    if (Math.abs(target - spec.value) < 0.002) continue;
    spec.value += (target - spec.value) * Math.min(1, dt * 7);
    if (Math.abs(target - spec.value) < 0.002) spec.value = target;
    applyInteractive(spec);
    moving = true;
  }
  // Mientras algo se mueve cambia la luz: sombras del sol y claridad de cada estancia.
  if (moving) updateDaylight();
  if (moving) renderer.shadowMap.needsUpdate = true;
}
// Puertas de paso. `hinge` es la bisagra (x, z) en el plano; la hoja cerrada va hacia +x.
// Posición, ancho y sentido de apertura medidos en el piso el 02/12/2026.
const DOORS = [
  // `flip`: la hoja cerrada va hacia −x. La del dormitorio 1 abre contra la pared derecha (foto).
  { id: 'door-bed1', hinge: [2.665, 3.7675], width: 0.6, flip: true, open: -Math.PI / 2, startsOpen: true },
  { id: 'door-bed2', hinge: [2.895, 3.79], width: 0.7, open: Math.PI / 2, startsOpen: true },
  { id: 'door-kitchen', hinge: [5.09, 3.79], width: 0.695, open: Math.PI / 2, startsOpen: true },
  // La del baño abre hacia el pasillo, con las bisagras del lado del salón (medido).
  { id: 'door-bath', hinge: [4.6, 4.82], width: 0.64, open: 1.5, startsOpen: true },
  // `exit`: aunque se abra, no se puede salir andando del piso.
  { id: 'door-entry', hinge: [2.37, 7.35], width: 0.84, open: Math.PI / 2, dark: true, exit: true },
];
function addDoors() {
  const h = Math.min(2.04, inside ? CEIL : state.walls);
  for (const door of DOORS) {
    const leaf = new THREE.Group(),
      w = door.width - 0.012,
      dir = door.flip ? -1 : 1,
      mat = door.dark ? mats.dark : mats.white;
    leaf.position.set(door.hinge[0], 0, door.hinge[1]);
    model.add(leaf);
    const panel = box(dir * (w / 2 + 0.006), h / 2, 0, w, h, 0.04, mat, leaf);
    panel.userData.nonSolid = true;
    if (h > 1.05)
      for (const dz of [-0.035, 0.035]) {
        const handle = box(dir * (w - 0.07), 1.02, dz, 0.11, 0.02, 0.022, mats.metal, leaf);
        handle.userData.nonSolid = true;
      }
    const x0 = door.hinge[0] - (door.flip ? door.width : 0);
    registerInteractive({
      ...door,
      kind: 'hinge',
      object: leaf,
      doorway: [x0, door.hinge[1] - 0.12, x0 + door.width, door.hinge[1] + 0.12],
    });
  }
  addBuiltInWardrobe();
  addBalconyDoor();
  addShutters();
}
// Puerta del balcón del dormitorio 1 (foto de la tasación): una sola hoja acristalada abatible,
// de unos 75 cm, con persiana. Posición en la pared y ancho son estimados. En la foto del
// comprador (02/12/2026) la manilla y la cinta de la persiana están en el lado del cabecero y
// las bisagras en el de la pared de enfrente: abre hacia el rincón de esa pared. Abierta solo a
// 90° deja 30 cm entre su canto y la esquina de la cama, así que se dibuja abierta del todo
// (unos 130°), recogida en ese rincón, que por eso tiene que quedar libre.
function addBalconyDoor() {
  const h = Math.min(1.87, inside ? CEIL : state.walls);
  if (h < 0.3) return;
  const quiet = (m) => ((m.userData.nonSolid = true), m),
    leaf = new THREE.Group(),
    w = 0.82;
  leaf.position.set(2.09, 0, -0.1);
  model.add(leaf);
  quiet(box(-w / 2, h / 2, 0, w - 0.1, h - 0.12, 0.012, mats.glass, leaf));
  for (const x of [-0.03, -w + 0.03]) quiet(box(x, h / 2, 0, 0.06, h, 0.045, mats.white, leaf));
  quiet(box(-w / 2, 0.04, 0, w, 0.08, 0.045, mats.white, leaf));
  if (h >= 1.87) quiet(box(-w / 2, h - 0.03, 0, w, 0.06, 0.045, mats.white, leaf));
  if (h > 1.1) quiet(box(-w + 0.05, 1.02, 0.04, 0.02, 0.13, 0.03, mats.metal, leaf));
  registerInteractive({
    id: 'door-balcony',
    kind: 'hinge',
    object: leaf,
    open: 2.3,
    doorway: [1.26, -0.24, 2.1, 0],
  });
}
// Persianas enrollables existentes (fotos de la tasación) en la puerta del balcón y en las
// ventanas del dormitorio 2 y la cocina. Se bajan pulsando su cajón, encima del hueco: cada
// pulsación pasa de subida a media altura y a bajada, y oscurecen la estancia casi del todo.
function addShutters() {
  if (!inside) return;
  const slats = new THREE.MeshStandardMaterial({ color: 0xe9e7e2, roughness: 0.7 });
  for (const [id, room, x0, x1, sill, head] of [
    ['shutter-bed1', 'bed1', 1.26, 2.1, 0, 1.9],
    ['shutter-bed2', 'bed2', 3.465, 4.42, 0.895, 1.855],
    ['shutter-kitchen', 'kitchen', 5.615, 6.245, 0.92, 1.89],
  ]) {
    const curtain = new THREE.Group(),
      drop = box((x0 + x1) / 2, -(head - sill) / 2, 0, x1 - x0, head - sill, 0.012, slats, curtain),
      housing = box((x0 + x1) / 2, head + 0.1, 0.03, x1 - x0 + 0.1, 0.19, 0.06, mats.white);
    curtain.position.set(0, head, -0.19);
    model.add(curtain);
    drop.userData.nonSolid = housing.userData.nonSolid = true;
    registerInteractive({
      id,
      kind: 'custom',
      object: drop,
      levels: [0, 0.5, 1],
      shade: room,
      blocks: 0.97,
      apply: (v) => {
        curtain.scale.y = Math.max(0.02, v);
        drop.castShadow = v > 0.1;
      },
    });
    housing.userData.toggleId = id;
  }
}
// Armario empotrado existente del dormitorio 1 (foto): hueco de 170 × 50 cm en la pared del fondo
// con dos hojas correderas blancas y una franja de madera a media altura. Las hojas se abren al
// pulsarlas (al abrir una se cierra la otra) y dejan ver balda, barra y ropa.
function addBuiltInWardrobe() {
  const cut = inside ? CEIL : state.walls,
    h = Math.min(2.0, cut),
    quiet = (m) => ((m.userData.nonSolid = true), m);
  quiet(box(0.825, h / 2, 4.21, 1.65, h, 0.012, mats.white));
  if (cut > 1.9) {
    quiet(box(0.825, 1.64, 3.98, 1.65, 0.02, 0.46, mats.white));
    quiet(box(0.825, 1.58, 3.98, 1.6, 0.02, 0.02, mats.metal));
  }
  const clothes = [mats.dark, mats.linen, mats.green, mats.oak, mats.cabinet, mats.tile];
  for (let i = 0, x = 0.12; x < 1.6; x += 0.085, i++) {
    const len = Math.min(1.0 - (i % 3) * 0.08, h - 0.2);
    if (len > 0.2)
      quiet(box(x, Math.min(1.56, h) - len / 2, 3.98, 0.04, len, 0.4, clothes[i % clothes.length]));
  }
  // Nadie entra andando en el armario, esté abierto o cerrado.
  box(0.825, 1, 3.76, 1.65, 2, 0.1, mats.white).visible = false;
  [
    [0.4175, 3.705, 1],
    [1.2325, 3.735, -1],
  ].forEach(([x, z, dir], k) => {
    const leaf = new THREE.Group();
    model.add(leaf);
    quiet(box(x, h / 2 + 0.01, z, 0.835, h - 0.02, 0.022, mats.white, leaf));
    if (h > 1.2) quiet(box(x, 1.08, z - 0.012, 0.835, 0.17, 0.004, mats.oak, leaf));
    quiet(
      box(
        x + dir * 0.4,
        Math.min(1.08, h / 2),
        z - 0.014,
        0.012,
        Math.min(0.5, h - 0.1),
        0.006,
        mats.metal,
        leaf,
      ),
    );
    registerInteractive({
      id: `bed1-builtin-${k}`,
      exclusive: 'bed1-builtin',
      kind: 'slide',
      object: leaf,
      axis: 'x',
      distance: dir * 0.8,
    });
  });
}

// ───────────────────────────── Vistas de maqueta (3D y planta) ─────────────────────────────
function world(x, y, z) {
  let s = state.scale / 100;
  return new THREE.Vector3((x - 3.19) * s, y, (z - 3.62) * s);
}
function overview() {
  leaveWalk();
  state.walls = 1.05;
  $('walls').value = 1.05;
  mode = 'orbit';
  camera.up.set(0, 1, 0);
  camera.fov = 40;
  camera.updateProjectionMatrix();
  camera.position.set(8.3, 10, 10.8).multiplyScalar(Math.max(1, 1.05 / camera.aspect));
  controls.target.set(0, 0, 0);
  controls.enableRotate = true;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.update();
  setActive();
  build();
}
function top() {
  leaveWalk();
  state.walls = 1.05;
  $('walls').value = 1.05;
  mode = 'top';
  camera.fov = 40;
  camera.updateProjectionMatrix();
  camera.up.set(0, 0, -1);
  camera.position.set(0, 17, 0);
  controls.target.set(0, 0, 0);
  controls.enableRotate = false;
  controls.update();
  setActive();
  build();
}
function setActive() {
  $('orbit').classList.toggle('active', mode === 'orbit');
  $('top').classList.toggle('active', mode === 'top');
}
function updateRoomInfo() {
  let r = rooms.find((r) => r.id === $('room').value);
  $('roomInfo').textContent = r
    ? r.info
    : 'Dormitorios y cocina dan a la calle; la entrada abre directamente al salón.';
  $('inside').disabled = false;
}
function focusRoom() {
  if (inside) {
    enterWalk($('room').value);
    return;
  }
  leaveWalk();
  let r = rooms.find((r) => r.id === $('room').value);
  if (!r) {
    overview();
    return;
  }
  updateRoomInfo();
  const t = world(r.x, 0, r.z);
  controls.target.copy(t);
  if (mode === 'top') {
    camera.position.copy(t).add(new THREE.Vector3(0, 9, 0));
  } else {
    camera.up.set(0, 1, 0);
    camera.position.copy(t).add(new THREE.Vector3(3.6, 5, 4.5));
  }
  controls.update();
}

// ───────────────────────────── Detalles, luz natural y lámparas ─────────────────────────────
function addDetails() {
  // The ceiling is visible only at eye level; plan views retain an open roof.
  const ceilingRects = [
    [0, 0, 6.42, 3.84],
    [0, 3.84, 1.75, 0.445],
    [1.655, 3.84, 2.69, 3.39],
    [4.345, 3.84, 1.665, 0.93],
    [4.45, 4.87, 0.96, 2.33],
  ];
  if (inside)
    for (const [x, z, w, d] of ceilingRects) box(x + w / 2, CEIL + 0.06, z + d / 2, w, 0.12, d, mats.wall);
  for (const [x, w] of [
    [2.03, 0.635],
    [2.895, 0.74],
    [5.09, 0.73],
  ])
    floorRect(x, 3.695, w, 0.145);
  floorRect(4.6, 4.77, 0.64, 0.1);
  // Entrance position/width remain provisional: photo supports a roughly central door, not measured coordinates.
  addDoors();
  addExterior();
  // Mecanismos eléctricos medidos o vistos en las fotos del 02/12/2026. `face` es hacia dónde
  // mira la placa: +x, −x, +z o −z.
  const plate = (x, y, z, face, sockets) => {
    const alongZ = face[1] === 'x',
      sign = face[0] === '+' ? 1 : -1,
      n = sockets || 1,
      len = 0.075 * n + 0.01;
    box(x, y, z, alongZ ? 0.024 : len, 0.09, alongZ ? len : 0.024, mats.white);
    for (let i = 0; i < n; i++) {
      const o = (i - (n - 1) / 2) * 0.075,
        px = alongZ ? x + sign * 0.014 : x + o,
        pz = alongZ ? z + o : z + sign * 0.014;
      if (sockets) {
        const outlet = cylinder(px, y, pz, 0.016, 0.008, mats.dark);
        outlet.rotation[alongZ ? 'z' : 'x'] = Math.PI / 2;
      } else box(px, y, pz, alongZ ? 0.008 : 0.04, 0.05, alongZ ? 0.04 : 0.008, mats.cabinet);
    }
  };
  // Dormitorio 1: cabecero en la pared izquierda, con dos columnas (enchufe doble abajo y enchufe
  // con interruptor arriba) separadas 1,71 m; un enchufe doble enfrente y el interruptor junto a
  // la puerta.
  for (const z of [0.9, 2.76]) {
    plate(0.012, 0.42, z, '+x', 2);
    plate(0.012, 0.85, z, '+x', 2);
  }
  plate(2.708, 0.42, 0.96, '-x', 2);
  plate(2.708, 1.1, 3.2, '-x');
  // Dormitorio 2: enchufe doble en la pared derecha, de 70 a 88 cm de la pared de la puerta, y
  // otro en la pared de la ventana, de 10 a 25 cm de la derecha. Interruptor junto al marco.
  plate(4.913, 0.41, 2.95, '-x', 2);
  plate(4.75, 0.42, 0.012, '+z', 2);
  plate(3.78, 1.1, 3.728, '-z');
  // Salón: toma de la tele (dos enchufes y antena) a 1,63 de la entrada y 1,07 de alto, que es el
  // único punto con enchufes; interruptor entre la ventana y la puerta de entrada.
  plate(1.667, 1.12, 5.49, '+x', 3);
  plate(3.41, 1.1, 7.218, '-z');
  // Baño: interruptor doble fuera, en el pasillo, y enchufe doble junto al espejo.
  plate(5.44, 1.05, 4.758, '-z');
  plate(5.398, 1.15, 5.06, '-x', 2);
  // Cuadro eléctrico y telefonillo a la derecha de la puerta de entrada.
  box(2.02, 1.5, 7.215, 0.34, 0.26, 0.03, mats.white);
  box(1.76, 1.5, 7.21, 0.07, 0.2, 0.04, mats.white);
  // Aire acondicionado sobre la ventana del dormitorio 2 y, en el dormitorio 1, sobre el tramo de
  // pared a la izquierda de la puerta del balcón (fotos).
  if (inside) box(3.94, 2.28, 0.11, 0.8, 0.27, 0.2, mats.white);
  if (inside) box(0.55, 2.2, 0.11, 0.8, 0.27, 0.2, mats.white);
  // Kitchen splashback, extraction hood and a warm under-cabinet strip.
  box(6.415, 1.185, 1.5125, 0.012, 0.61, 2.845, mats.marble || mats.tile);
  if (inside) {
    box(6.17, 1.69, 2.0375, 0.48, 0.06, 0.59, mats.metal);
    // Dos enchufes en el frente de azulejo, entre el fregadero y la placa (foto).
    box(6.406, 1.12, 1.52, 0.012, 0.085, 0.16, mats.white);
    const stripMat = new THREE.MeshStandardMaterial({
      color: 0xffecd2,
      emissive: 0xffdab2,
      emissiveIntensity: 1.2,
    });
    mats.strip = stripMat;
    // La tira bajo los muebles altos alumbra de verdad la encimera (dos puntos de luz).
    stripLights = [1.5, 2.5].map((z) => {
      const l = new THREE.PointLight(0xfff4e6, 0, 1.9, 2);
      l.position.set(6.24, 1.4, z);
      model.add(l);
      return l;
    });
    box(6.38, 1.47, 2.11, 0.03, 0.012, 1.62, stripMat);
  }
  // Flush ceiling luminaires, using warm local illumination rather than an open roof.
  if (inside) {
    // Un plafón por estancia (genéricos, sin producto); cada uno se enciende por separado,
    // pulsándolo o desde «Luces de la casa». El de la cocina lleva también la tira bajo los muebles.
    for (const [x, z, power, id, fillAt] of [
      // Potencia proporcionada a la superficie de cada estancia: la misma lámpara deslumbra en
      // la cocina (5 m², paredes blancas a 70 cm) y se queda corta en un dormitorio.
      [1.36, 1.85, 12, 'lamp-bed1', [2.15, 1.5, 3.1]],
      [3.875, 1.87, 10, 'lamp-bed2', [3.3, 1.5, 3.1]],
      [5.42, 1.87, 6.5, 'lamp-kitchen'],
      [4.93, 5.9, 4.5, 'lamp-bath'],
      [5.2, 4.3, 5, 'lamp-hall'],
    ]) {
      const top = id === 'lamp-kitchen' ? 2.335 : CEIL;
      const glow = new THREE.MeshStandardMaterial({
          color: 0xfff6e8,
          emissive: 0xffe6c4,
          emissiveIntensity: 0,
        }),
        rim = cylinder(x, top - 0.035, z, 0.13, 0.035, mats.white),
        disc = cylinder(x, top - 0.06, z, 0.11, 0.012, glow),
        // Punto de luz con sombras justo bajo el techo: las paredes y las puertas cerradas la
        // cortan, así que solo sale de la estancia por los huecos abiertos. Apagada no se calcula.
        light = roomLamp(0xffedda, x, top - 0.15, z),
        // En las estancias grandes, una segunda luz más débil desde otro punto, también con
        // sombras: hace de luz rebotada en las paredes, para que la sombra de un mueble no quede
        // negra, y tampoco atraviesa tabiques.
        fill = fillAt && !LOW_POWER && roomLamp(0xfff1e2, ...fillAt),
        // Y un resplandor muy corto a ras de suelo, sin sombras: aclara el suelo y los bajos de
        // los muebles, que es donde se juntan las sombras de las otras dos. Su alcance (1,9 m)
        // apenas pasa de los tabiques.
        low = fillAt && floorGlow(x, z);
      registerInteractive({
        id,
        kind: 'custom',
        object: disc,
        apply: (v) => {
          light.intensity = power * 0.5 * v;
          light.visible = v > 0.001;
          if (fill) {
            fill.intensity = power * 0.16 * v;
            fill.visible = light.visible;
          }
          // Sin la luz de relleno, el resplandor del suelo sube un poco para compensar.
          if (low) low.intensity = power * (fill ? 0.06 : 0.11) * v;
          glow.emissiveIntensity = 1.6 * v;
          if (id === 'lamp-kitchen' && mats.strip) {
            mats.strip.emissiveIntensity = 1.2 * v;
            for (const l of stripLights) l.intensity = 0.9 * v;
          }
        },
      });
      rim.userData.toggleId = id;
    }
    // Salón: panel LED de techo IKEA JETSTRÖM de 60 × 60 cm (4600 lm, 38 W, de 2200 a 4000 K,
    // regulable), en el punto de luz del centro. Al pulsarlo se enciende o se apaga; la
    // intensidad y el tono se eligen en «Luces de la casa».
    const frame = box(3.0, CEIL - 0.0275, 5.5, 0.6, 0.055, 0.6, mats.white),
      faceMat = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, emissive: 0xfff0dc, emissiveIntensity: 0 }),
      face = box(3.0, CEIL - 0.057, 5.5, 0.56, 0.006, 0.56, faceMat),
      panelLight = roomLamp(0xfff0dc, 3.0, CEIL - 0.15, 5.5),
      panelFill = LOW_POWER ? new THREE.PointLight(0xfff0dc, 0, 0.01) : roomLamp(0xfff0dc, 3.7, 1.5, 4.5),
      panelLow = floorGlow(3.25, 5.5);
    frame.userData.product = face.userData.product = 'ceilinglight';
    frame.castShadow = face.castShadow = false;
    registerInteractive({
      id: 'living-light',
      kind: 'custom',
      object: face,
      dimmer: true,
      apply: (v) => {
        panelLight.intensity = 9 * v;
        panelLight.visible = v > 0.001;
        panelFill.intensity = 2.6 * v;
        panelLow.intensity = 0.8 * v;
        panelFill.visible = panelLight.visible;
        panelFill.color.copy(lampColor(lampTone));
        panelLight.color.copy(lampColor(lampTone));
        faceMat.emissive.copy(lampColor(lampTone));
        faceMat.emissiveIntensity = 2.2 * v;
      },
    });
    frame.userData.toggleId = 'living-light';
  }
}
// Exterior visto desde el balcón y las ventanas: los edificios vecinos como volúmenes con sus
// alturas (plantas del Catastro × 3 m), la calle y el resto del propio edificio por debajo y por
// encima del piso. Los datos están en exterior.json, que es privado y opcional: sin él no se
// dibuja nada. Solo en el recorrido; no dan sombra (de eso se encarga SKYLINE).
let exterior = null;
let facadeMap = null;
function addExterior() {
  if (!inside || !exterior) return;
  if (!facadeMap) {
    // Un vano de 3 × 3 m: paño de fachada con una ventana oscura y su marco.
    const c = document.createElement('canvas');
    c.width = c.height = 96;
    const g = c.getContext('2d');
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 96, 96);
    g.fillStyle = '#e6e2da';
    g.fillRect(0, 88, 96, 8);
    g.fillStyle = '#d9d5cc';
    g.fillRect(31, 24, 34, 42);
    g.fillStyle = '#4a555e';
    g.fillRect(33, 26, 30, 38);
    g.fillStyle = '#687580';
    g.fillRect(33, 26, 14, 38);
    facadeMap = bakeTexture(c);
    facadeMap.wrapS = facadeMap.wrapT = THREE.RepeatWrapping;
    facadeMap.repeat.set(1 / 3, 1 / 3);
    facadeMap.colorSpace = THREE.SRGBColorSpace;
  }
  const tones = ['#c2ad96', '#d2c5b2', '#a9836b', '#ddd5c6', '#b48f76', '#cbbfae'],
    // Algo de luz propia: las fachadas de enfrente están a contraluz por la mañana y, sin ella,
    // quedarían negras (aquí no hay luz rebotada de la calle).
    walls = tones.map(
      (color) =>
        new THREE.MeshLambertMaterial({
          color,
          map: facadeMap,
          emissive: color,
          emissiveMap: facadeMap,
          emissiveIntensity: 0.3,
        }),
    ),
    roof = new THREE.MeshLambertMaterial({ color: '#8d7f74', emissive: '#8d7f74', emissiveIntensity: 0.2 }),
    street = -exterior.flatFloor,
    quiet = (mesh) => {
      mesh.userData.nonSolid = true;
      mesh.castShadow = mesh.receiveShadow = false;
      model.add(mesh);
      for (const m of [mesh.material].flat()) m.userData.outdoor ??= m.emissiveIntensity;
      return mesh;
    },
    block = (ring, y0, y1, wall) => {
      if (y1 - y0 < 0.3) return;
      const shape = new THREE.Shape(ring.map(([x, z]) => new THREE.Vector2(x, -z))),
        geo = new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false });
      geo.rotateX(-Math.PI / 2);
      quiet(new THREE.Mesh(geo, [roof, wall])).position.y = y0;
    };
  exterior.parts.forEach((part, i) => {
    // En móvil solo los edificios de las calles inmediatas: lo de detrás apenas se ve.
    if (LOW_POWER && Math.min(...part.ring.map(([x, z]) => Math.hypot(x - 3.4, z))) > 60) return;
    const top = street + part.floors * exterior.floorHeight,
      wall = walls[Math.round(Math.abs(part.ring[0][0] * 0.11 + part.ring[0][1] * 0.07)) % walls.length];
    if (part.own) {
      // El propio edificio: solo lo que queda por debajo del suelo del piso y por encima del techo.
      block(part.ring, street, -0.2, walls[1]);
      block(part.ring, 2.78, top, walls[1]);
    } else block(part.ring, street, top, wall);
  });
  const ground = quiet(
    new THREE.Mesh(
      new THREE.PlaneGeometry(420, 420),
      new THREE.MeshLambertMaterial({ color: '#a19d94', emissive: '#a19d94', emissiveIntensity: 0.25 }),
    ),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(3, street - 0.02, 0);
  // Calles (trazado de OpenStreetMap): calzada de asfalto sobre el plano de aceras, y coches
  // genéricos aparcados en un lado. Los anchos son supuestos: OSM no los da.
  const lit = (color) => {
      const m = new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.25 });
      m.userData.outdoor = 0.25;
      return m;
    },
    asphalt = lit('#4d4d4c'),
    glass = lit('#2b3238'),
    paints = ['#b9bcc0', '#2f3338', '#e8e6e1', '#7d2b2a', '#31506e', '#8b8f94', '#1d1f22'].map(lit),
    bodyGeo = new THREE.BoxGeometry(4.3, 0.7, 1.75),
    cabinGeo = new THREE.BoxGeometry(2.3, 0.55, 1.6);
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const road of exterior.roads || []) {
    const total = road.width + (road.park ? 1.5 : 0);
    road.line.forEach(([x1, z1], i) => {
      const joint = quiet(
        new THREE.Mesh(new THREE.CylinderGeometry(total / 2, total / 2, 0.02, 20), asphalt),
      );
      joint.position.set(x1, street, z1);
      if (i === road.line.length - 1) return;
      const [x2, z2] = road.line[i + 1],
        length = Math.hypot(x2 - x1, z2 - z1),
        angle = -Math.atan2(z2 - z1, x2 - x1),
        strip = quiet(new THREE.Mesh(new THREE.BoxGeometry(length, 0.02, total), asphalt));
      strip.position.set((x1 + x2) / 2, street, (z1 + z2) / 2);
      strip.rotation.y = angle;
      if (!road.park || Math.hypot((x1 + x2) / 2 - 3.4, (z1 + z2) / 2) > (LOW_POWER ? 40 : 90)) return;
      const ux = (x2 - x1) / length,
        uz = (z2 - z1) / length,
        side = total / 2 - 1;
      for (let at = 7; at < length - 7; at += 5.4) {
        if (random() < 0.2) continue;
        const cx = x1 + ux * at - uz * side,
          cz = z1 + uz * at + ux * side,
          paint = paints[Math.floor(random() * paints.length)];
        for (const [geo, mat, y, shift] of [
          [bodyGeo, paint, 0.5, 0],
          [cabinGeo, glass, 1.1, -0.2],
        ]) {
          const mesh = quiet(new THREE.Mesh(geo, mat));
          mesh.position.set(cx + ux * shift, street + y, cz + uz * shift);
          mesh.rotation.y = angle;
        }
      }
    });
  }
}
fetch('./exterior.json')
  .then((response) => (response.ok ? response.json() : null))
  .then((data) => {
    exterior = data;
    if (data && inside) build();
  })
  .catch(() => {});
// Luz de una lámpara de techo: punto de luz con sombras, apagado (e invisible) al crearse.
function roomLamp(color, x, y, z) {
  const light = new THREE.PointLight(color, 0, 7, 1.8);
  light.position.set(x, y, z);
  light.castShadow = true;
  light.shadow.mapSize.set(LOW_POWER ? 256 : 512, LOW_POWER ? 256 : 512);
  light.shadow.bias = -0.001;
  light.shadow.normalBias = 0.015;
  light.shadow.camera.near = 0.05;
  light.shadow.camera.far = 8;
  light.visible = false;
  model.add(light);
  return light;
}
function floorGlow(x, z) {
  const light = new THREE.PointLight(0xfff1e2, 0, 1.9, 1);
  light.position.set(x, 0.45, z);
  model.add(light);
  return light;
}
function addDaylight() {
  // Diffuse sky contribution enters at the openings; room brightness is not uniform.
  if (!inside) return;
  // Approximate diffuse bounces from the larger street openings, locally per room.
  for (const [x, z, power, room] of [
    [1.36, 1.5, 4.8, 'bed1'],
    [3.875, 1.5, 3.8, 'bed2'],
    // Rebote de las paredes del fondo del dormitorio 2: sin él, lo que mira hacia la entrada
    // (el costado de un armario blanco) sale casi negro de día.
    [3.6, 3.3, 1.6, 'bed2'],
    [5.5, 1.5, 2.6, 'kitchen'],
    [3.0, 5.45, 2.4, 'living'],
  ]) {
    const l = new THREE.PointLight(z > 4 ? 0xffefd9 : 0xf1f3f4, power, 4.4, 2);
    l.position.set(x, 1.7, z);
    l.userData.base = power;
    l.userData.room = room;
    l.castShadow = false;
    model.add(l);
    skyLights.push(l);
  }
  for (const [x, y, z, tx, tz, power] of [
    [1.68, 1.3, -0.3, 1.68, 2.5, 9],
    [3.94, 1.5, -0.3, 3.94, 2.5, 7],
    [5.93, 1.5, -0.3, 5.6, 2.5, 5],
    [3.86, 1.4, 7.55, 3.3, 5.4, 1.6],
    [5.13, 1.75, 7.55, 4.93, 5.8, 0.7],
  ]) {
    if (LOW_POWER && power < 1) continue;
    const l = new THREE.SpotLight(0xe6edf5, power, 9, Math.PI * 0.39, 1, 2);
    l.position.set(x, y, z);
    l.target.position.set(tx, 0.65, tz);
    // Solo las dos entradas de luz grandes proyectan sombra: el número de mapas de sombra es limitado.
    l.castShadow = power > 6 && !LOW_POWER;
    l.shadow.mapSize.set(512, 512);
    l.shadow.bias = -0.0001;
    l.shadow.normalBias = 0.012;
    l.userData.base = power;
    model.add(l, l.target);
    skyLights.push(l);
  }
}
function solarState() {
  const h = Number(daylight.hour),
    probe = new Date(`${daylight.date}T12:00:00Z`),
    offsetString = new Intl.DateTimeFormat('en', { timeZone: 'Europe/Madrid', timeZoneName: 'shortOffset' })
      .formatToParts(probe)
      .find((x) => x.type === 'timeZoneName').value;
  const offset = Number(offsetString.match(/GMT([+-]\d+)/)?.[1] || 0);
  const d = new Date(`${daylight.date}T00:00:00Z`);
  d.setUTCMinutes(Math.round((h - offset) * 60));
  const p = SunCalc.getPosition(d, 40.4168, -3.7038);
  return {
    elevation: p.altitude,
    azimuth: ((p.azimuth * 180) / Math.PI + 180 + 360) % 360,
    date: d.toISOString(),
  };
}
// Perfil del cielo visto desde las ventanas de la fachada: altura (en grados) a la que hay que
// subir la vista para ver por encima de los edificios de enfrente, cada 5° de rumbo desde el
// norte. Calculado con las plantas y el número de pisos de los edificios vecinos del Catastro,
// suponiendo 3 m por piso y las ventanas a 7,2 m de la calle; 90 = detrás de la propia fachada.
// prettier-ignore
const SKYLINE = [6, 5, 5, 6, 6, 6, 5, 5, 4, 5, 4, 10, 10, 12, 13, 20, 23, 23, 22, 22, 19, 18, 19, 23, 27, 28, 25, 22, 19, 16, 12, 6, 7, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 3, 6];
function skylineAt(azimuth) {
  const at = (((azimuth % 360) + 360) % 360) / 5,
    i = Math.floor(at),
    a = SKYLINE[i % 72],
    b = SKYLINE[(i + 1) % 72];
  return a === 90 || b === 90 ? Math.min(a, b) : a + (b - a) * (at - i);
}
// Cuánto sol directo llega a la fachada (0 tapado … 1 despejado), con un margen de 2°.
function sunClear(p) {
  const elevation = (p.elevation * 180) / Math.PI;
  return Math.min(1, Math.max(0, (elevation - skylineAt(p.azimuth)) / 2));
}
function updateDaylight() {
  const p = solarState(),
    delta = ((p.azimuth - daylight.facade) * Math.PI) / 180,
    above = Math.max(0, Math.sin(p.elevation)),
    sky = Math.min(1, Math.max(0, (p.elevation + 0.08) / 0.35));
  if (inside) {
    sun.position.set(
      Math.sin(delta) * Math.cos(p.elevation) * 30,
      Math.sin(p.elevation) * 30,
      -Math.cos(delta) * Math.cos(p.elevation) * 30,
    );
    // Los edificios de enfrente tapan el sol bajo: sin sol directo hasta que los supera.
    sun.intensity = p.elevation > 0 ? 2.8 * Math.pow(above, 0.4) * sunClear(p) : 0;
    sun.color.set(p.elevation < 0.22 ? 0xffd4a0 : 0xfff3de);
  } else {
    // Maqueta y planta: luz de estudio fija, para que el plano se lea igual a cualquier hora.
    // Es una luz envolvente y blanca, como la de una foto de catálogo: las caras en sombra
    // quedan solo un poco más oscuras y conservan su color. La hora y la orientación solo
    // afectan al recorrido interior.
    sun.position.set(-7, 26, -9);
    sun.intensity = 0.9;
    sun.color.set(0xffffff);
  }
  // En la maqueta el color en pantalla debe ser el del material (reproducción neutra); en el
  // recorrido se mantiene la respuesta de película, pensada para interiores con sol y sombra.
  renderer.toneMapping = inside ? THREE.ACESFilmicToneMapping : THREE.NeutralToneMapping;
  renderer.toneMappingExposure = inside ? 0.96 : 1;
  hemi.color.set(inside ? 0xeef2f7 : 0xffffff);
  hemi.groundColor.set(inside ? 0x8e8273 : 0xcfcac2);
  // Con lámparas encendidas, un poco de claridad general hace de luz rebotada: la estancia de
  // al lado queda en penumbra en vez de en negro. Es muy poca y no distingue estancias.
  const lampsOn = interactives.reduce(
    (sum, spec) => sum + (/^lamp-|^living-light$/.test(spec.id) ? spec.value : 0),
    0,
  );
  hemi.intensity = inside ? 0.025 + 0.4 * sky + Math.min(0.1, 0.035 * lampsOn) : 2.2;
  fill.intensity = inside ? 0 : 0.45;
  scene.environmentIntensity = inside ? 0.04 + 0.16 * sky + Math.min(0.08, 0.03 * lampsOn) : 0.3;
  scene.background.set(inside ? (sky > 0.3 ? '#aebfcb' : '#293541') : '#e9ece4');
  // Claridad difusa de cada estancia: baja con su cortina o estor corridos. El salón apenas
  // tiene ventana y la recibe de los dormitorios y la cocina a través de sus puertas, así que
  // depende de que estén abiertas y de que esas estancias no estén a oscuras.
  const doorOpen = (id) => interactives.find((spec) => spec.id === id)?.value ?? 1,
    // Persiana y cortina de una misma estancia se combinan: cada una deja pasar su parte.
    lit = (room) =>
      Object.values(shade).reduce(
        (light, [where, blocked]) => (where === room ? light * (1 - blocked) : light),
        1,
      ),
    living =
      0.3 +
      0.7 *
        ((doorOpen('door-bed1') * lit('bed1') +
          doorOpen('door-bed2') * lit('bed2') +
          doorOpen('door-kitchen')) /
          3);
  // Fachadas y calle llevan algo de luz propia de día; de noche se apaga casi del todo.
  model.traverse((o) => {
    for (const m of o.isMesh ? [o.material].flat() : [])
      if (m.userData.outdoor) m.emissiveIntensity = m.userData.outdoor * (0.06 + 0.94 * sky);
  });
  for (const l of skyLights) {
    const room = l.userData.room;
    l.intensity = l.userData.base * sky * (room === 'living' ? living : room ? lit(room) : 1);
  }
  // Imagen de un proyector: con luz de día en la estancia se ve lavada; a oscuras, entera.
  for (const spec of interactives)
    if (spec.screen)
      spec.image.material.opacity =
        spec.value * (inside ? Math.max(0.12, 1 - 0.9 * lit(spec.screen) * sky) : 0.9);
  const compass = ['norte', 'nordeste', 'este', 'sureste', 'sur', 'suroeste', 'oeste', 'noroeste'][
      Math.round(p.azimuth / 45) % 8
    ],
    onFacade = p.elevation > 0 && Math.cos(delta) > 0;
  $('sunInfo').textContent =
    p.elevation <= 0
      ? 'Es de noche.'
      : `Sol al ${compass}, a ${((p.elevation * 180) / Math.PI).toFixed(0)}° de altura: ${
          !onFacade
            ? 'ya no da en la fachada'
            : sunClear(p) < 0.5
              ? 'lo tapan los edificios de enfrente'
              : 'da en la fachada de dormitorios y cocina'
        }.`;
  // Una luz a cero se sigue calculando en cada píxel: se desactiva mientras no alumbra.
  model.traverse((o) => {
    if (o.isPointLight || o.isSpotLight) o.visible = o.intensity > 0.0005;
  });
  $('dayHourValue').textContent =
    `${String(Math.floor(daylight.hour)).padStart(2, '0')}:${daylight.hour % 1 ? '30' : '00'} Madrid`;
  renderer.shadowMap.needsUpdate = true;
}
for (const [id, key] of [
  ['dayDate', 'date'],
  ['dayHour', 'hour'],
]) {
  $(id).value = daylight[key];
  $(id).oninput = (e) => {
    if (key === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(e.target.value)) return;
    daylight[key] = key === 'date' ? e.target.value : Number(e.target.value);
    updateDaylight();
  };
}
// «Luces de la casa»: cada luz es una pieza pulsable más; aquí se encienden, se apagan y se
// regulan sin tener que apuntarles. El panel del salón y la tira son regulables; el resto, no.
const LAMPS = [
  { id: 'living-light', name: 'Salón · panel del techo', dim: true },
  { id: 'living-strip', name: 'Salón · tira tras la tele', dim: true },
  { id: 'lamp-hall', name: 'Paso' },
  { id: 'lamp-bed1', name: 'Dormitorio 1' },
  { id: 'lamp-bed2', name: 'Dormitorio 2' },
  { id: 'lamp-kitchen', name: 'Cocina' },
  { id: 'lamp-bath', name: 'Baño' },
];
const lampLevel = (id) => (typeof openState[id] === 'number' ? openState[id] : openState[id] ? 1 : 0);
for (const lamp of LAMPS) {
  const row = document.createElement('label');
  row.className = lamp.dim ? 'lamp-row dim' : 'lamp-row check';
  const input = document.createElement('input');
  input.id = `lamp-${lamp.id}`;
  if (lamp.dim) {
    Object.assign(input, { type: 'range', min: 0, max: 100, step: 1, value: 0 });
    const out = document.createElement('output');
    row.append(lamp.name + ' ', out, input);
    input.oninput = () => {
      openState[lamp.id] = input.value / 100;
      out.textContent = input.value > 0 ? `${input.value} %` : 'apagada';
    };
  } else {
    input.type = 'checkbox';
    row.append(input, ' ' + lamp.name);
    input.onchange = () => (openState[lamp.id] = input.checked ? 1 : 0);
  }
  $('lampList').append(row);
}
function syncLampControls() {
  for (const lamp of LAMPS) {
    const input = $(`lamp-${lamp.id}`),
      level = lampLevel(lamp.id);
    if (!input) continue;
    if (lamp.dim) {
      input.value = Math.round(level * 100);
      input.previousElementSibling.textContent = level > 0 ? `${input.value} %` : 'apagada';
    } else input.checked = level > 0;
  }
}
syncLampControls();
for (const [button, level] of [
  ['lampsOn', 1],
  ['lampsOff', 0],
]) {
  $(button).onclick = () => {
    for (const lamp of LAMPS) openState[lamp.id] = level;
    syncLampControls();
  };
}
$('lampTone').oninput = (e) => {
  lampTone = Number(e.target.value);
  $('lampToneValue').textContent =
    `${lampTone} K · ${lampTone < 2500 ? 'muy cálida' : lampTone < 3100 ? 'cálida' : lampTone < 3600 ? 'neutra' : 'fría'}`;
  const panel = interactives.find((spec) => spec.id === 'living-light');
  if (panel) applyInteractive(panel);
};

// ───────────────────────────── Recorrido en primera persona ─────────────────────────────
const avatar = new THREE.Group();
scene.add(avatar);
const trouser = new THREE.MeshStandardMaterial({ color: 0x353c40, roughness: 0.98 }),
  shoeMat = new THREE.MeshStandardMaterial({ color: 0x292c2b, roughness: 0.8 }),
  soleMat = new THREE.MeshStandardMaterial({ color: 0xbab7af, roughness: 0.95 });
const pelvis = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), trouser);
pelvis.scale.set(0.18, 0.12, 0.15);
pelvis.position.set(0, 0.98, 0.13);
avatar.add(pelvis);
const shirt = new THREE.MeshStandardMaterial({ color: 0x606b71, roughness: 1 });
const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.17, 0.45, 24), shirt);
torso.scale.z = 0.68;
torso.position.set(0, 1.265, 0.15);
avatar.add(torso);
const legs = [];
for (const side of [-1, 1]) {
  const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.062, 0.46, 14), trouser),
    shin = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.045, 0.46, 14), trouser);
  const foot = new THREE.Group(),
    shoe = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), shoeMat),
    sole = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 10), soleMat);
  shoe.scale.set(0.057, 0.052, 0.143);
  shoe.position.set(0, 0.066, -0.035);
  sole.scale.set(0.058, 0.016, 0.145);
  sole.position.set(0, 0.016, -0.035);
  foot.add(shoe, sole);
  avatar.add(thigh, shin, foot);
  legs.push({ side, thigh, shin, foot });
}
function bone(mesh, a, b) {
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.scale.y = a.distanceTo(b) / 0.46;
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
}
function updateAvatar() {
  avatar.visible = inside;
  avatar.position.set(walker.x, 0, walker.z);
  avatar.rotation.y = yaw;
  const activity = walker.activity;
  for (const leg of legs) {
    const phase = (walker.phase / 2 + (leg.side === 1 ? 0.5 : 0)) % 1,
      swing = phase < 0.4,
      t = swing ? phase / 0.4 : (phase - 0.4) / 0.6;
    const forward = (swing ? 0.372 - 0.744 * t : -0.372 + 0.744 * t) * Math.min(1, activity * 5),
      lift = swing ? Math.sin(t * Math.PI) * 0.07 * activity : 0;
    const speed = Math.hypot(walker.vx, walker.vz),
      dx = speed > 0.01 ? (Math.cos(yaw) * walker.vx - Math.sin(yaw) * walker.vz) / speed : 0,
      dz = speed > 0.01 ? (Math.sin(yaw) * walker.vx + Math.cos(yaw) * walker.vz) / speed : -1;
    const ankle = new THREE.Vector3(leg.side * 0.105 - dx * forward, 0.1 + lift, -0.05 - dz * forward),
      hip = new THREE.Vector3(leg.side * 0.1, 0.98 + walker.bob * 0.4, 0.09);
    const mid = hip.clone().add(ankle).multiplyScalar(0.5),
      half = hip.distanceTo(ankle) / 2;
    mid.z -= Math.sqrt(Math.max(0, 0.47 * 0.47 - half * half));
    bone(leg.thigh, hip, mid);
    bone(leg.shin, mid, ankle);
    leg.foot.position.set(ankle.x, lift, ankle.z);
    leg.foot.rotation.x = swing ? Math.sin(t * Math.PI * 2) * 0.1 * activity : 0;
  }
}
function leaveWalk() {
  inside = false;
  keys.clear();
  walker.stop();
  avatar.visible = false;
  controls.enabled = true;
  document.body.classList.remove('walking');
  if (document.pointerLockElement) document.exitPointerLock();
  $('walkHud').hidden = true;
  camera.up.set(0, 1, 0);
}
function enterWalk(id = 'living') {
  showProduct(null);
  posture = null;
  avatar.visible = true;
  document.body.classList.remove('seated');
  $('standUp').hidden = true;
  const starts = {
    livingDecor: [2.7, 6.9, -0.28],
    living: [2.7, 6.9, 0],
    livingWindow: [2.7, 4.4, Math.PI],
    bed1: [2.35, 3.1, 0.55],
    bed2: [3.27, 3.25, -0.15],
    kitchen: [5.42, 3.2, 0],
    bath: [4.78, 5.15, -2.75],
  };
  let [x, z, a] = starts[id] || starts.living;
  inside = true;
  walkPaused = false;
  keys.clear();
  renderer.domElement.focus({ preventScroll: true });
  mode = 'walk';
  controls.enabled = false;
  document.body.classList.add('walking');
  $('walkHud').hidden = false;
  $('walkRoom').value = starts[id] ? id : 'living';
  camera.up.set(0, 1, 0);
  camera.fov = 65;
  camera.updateProjectionMatrix();
  camera.position.copy(world(x, EYE_HEIGHT, z));
  yaw = a;
  walker.reset(camera.position.x, camera.position.z, a);
  pitch =
    id === 'livingDecor' ? -0.12 : id === 'bed1' ? -0.3 : id === 'bed2' ? -0.22 : id === 'bath' ? -0.45 : 0;
  camera.rotation.set(pitch, yaw, 0, 'YXZ');
  $('walkMessage').textContent = '↑ ↓ avanzar / retroceder · ← → girar · arrastra para mirar';
  build();
}
function canStand(x, z) {
  const r = BODY_RADIUS;
  for (const b of [...colliders, ...closedDoors]) {
    const nx = Math.max(b.min.x, Math.min(x, b.max.x)),
      nz = Math.max(b.min.z, Math.min(z, b.max.z));
    if ((x - nx) ** 2 + (z - nz) ** 2 < r * r) return false;
  }
  return true;
}
// A changed layout must never leave the player inside newly placed furniture.
function unstickWalker() {
  if (canStand(walker.x, walker.z)) return;
  const safe = [
    [2.9, 7.0],
    [3.0, 4.2],
    [2.35, 3.1],
    [3.85, 3.2],
    [5.42, 3.2],
  ].map(([x, z]) => world(x, EYE_HEIGHT, z));
  safe.sort(
    (a, b) => Math.hypot(a.x - walker.x, a.z - walker.z) - Math.hypot(b.x - walker.x, b.z - walker.z),
  );
  const p = safe.find((p) => canStand(p.x, p.z));
  if (p) {
    keys.clear();
    walker.reset(p.x, p.z, yaw);
    camera.position.copy(p);
    walkPaused = false;
  }
}
// Sentarse y tumbarse: al tocar un asiento o una cama en el recorrido, su ficha ofrece hacerlo.
// Cada mueble se usa como en la realidad, no «donde estabas mirando»:
//  · sofá: sentado contra el respaldo, de cara a la tele. Tumbarse solo con el arrastre sacado
//    («Tele tumbados»: recostado hacia la tele) o hecho cama («Noche»: a lo largo, 128 × 190);
//  · camas: sentado contra el cabecero o tumbado con la cabeza en la almohada, mirando a los pies;
//  · sillas: en el asiento, de cara a donde mira la silla;
//  · pufs y sillas de suelo: de cara a la tele.
// Cualquier flecha (o «Levantarse») te pone de pie donde estabas.
const SEATS = [
  'sofa',
  'sofa3',
  'sofanal',
  'chair',
  'foldchair',
  'workchair',
  'pouf',
  'floorchair',
  'bed',
  'mattress',
  'bed1-bed',
  'bed1-mattress',
];
let posture = null,
  seatHit = null;
// El ÄLVDALEN solo tiene la posición de cama («Invitados a dormir»): entonces se puede tumbar.
const sofaOpen = () => ['bed', 'nallounge', 'nalbed', 'alvbed', 'tgbed', 'tmbed', 'trbed', 'eabed', 'vabed'].includes(state.livingLayout);
const isSofa = (id) => id === 'sofa' || id === 'sofanal' || id === 'sofa3' || id === 'sofasalt';
// Un mueble abierto no se usa: con el canapé levantado no hay cama, y la silla plegable solo
// existe como asiento cuando está desplegada (entonces tiene `seat`; plegada contra la pared, no).
const pieceOpen = (id) => {
  const spec = interactives.find((x) => x.id === id);
  return Boolean(spec) && isOpen(spec);
};
const canSit = (hit) => {
  if (hit.root?.userData.seat.kind === 'bed') return !pieceOpen(hit.toggle);
  if (hit.id === 'workchair') return pieceOpen(hit.toggle); // metida bajo la mesa no hay sitio
  if (['chair', 'foldchair', 'workchair'].includes(hit.id)) return Boolean(hit.root);
  return ['sofa', 'sofa3', 'sofanal', 'sofasalt', 'pouf', 'floorchair', 'bench', 'salonchair', 'balconychairs'].includes(hit.id);
};
const canLie = (hit) =>
  hit.root?.userData.seat.kind === 'bed' ? !pieceOpen(hit.toggle) : isSofa(hit.id) && sofaOpen();
// Texto del botón de una pieza que se abre o se enciende, según lo que sea y cómo esté.
function toggleLabel(id) {
  const on = isOpen(interactives.find((spec) => spec.id === id) || { id }),
    words = /^(tv|bed1-projector|living-)/.test(id)
      ? ['Encender', 'Apagar']
      : /canape/.test(id)
        ? ['Abrir el arcón', 'Cerrar el arcón']
        : /-desk$/.test(id)
          ? ['Abrir mesa y silla', 'Recoger mesa y silla']
          : /-drawers$/.test(id)
            ? ['Abrir el cajón', 'Cerrar el cajón']
            : id === 'balcony-table'
              ? ['Plegar mesita', 'Abrir mesita']
              : id === 'ulisse-lift'
              ? ['Subir la mesa', 'Bajar la mesa']
              : /-lift$/.test(id)
                ? ['Subir la mesa para trabajar de pie', 'Bajar la mesa']
              : /-chair$/.test(id)
                ? ['Sacar la silla', 'Meter la silla bajo la mesa']
                : ['Abrir', 'Cerrar'];
  return words[on ? 1 : 0];
}
let cardToggle = null;
const facing = (dx, dz) => Math.atan2(-dx, -dz);
function takeSeat(lying) {
  if (!seatHit) return;
  const k = state.scale / 100,
    seat = seatHit.root?.userData.seat,
    at = seatHit.point,
    local = model.worldToLocal(at.clone()); // punto tocado, en metros del plano
  let eye,
    look,
    tilt = lying ? 0.2 : -0.05;
  if (seat?.kind === 'bed') {
    // Almohada más cercana al punto tocado; los pies quedan hacia el centro de la cama.
    const pillows = seat.pillows.map((p) => p.getWorldPosition(new THREE.Vector3())),
      head = pillows.sort((a, b) => a.distanceTo(at) - b.distanceTo(at))[0],
      centre = seatHit.root.getWorldPosition(new THREE.Vector3()),
      mid = pillows.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(pillows.length),
      dir = new THREE.Vector3(centre.x - mid.x, 0, centre.z - mid.z).normalize();
    // Tumbado: cabeza sobre la almohada, ojos por encima del nórdico. Sentado: espalda en el
    // cabecero, ojos 55 cm por encima de la almohada.
    eye = lying
      ? new THREE.Vector3(head.x + dir.x * 0.1 * k, head.y + 0.22 * k, head.z + dir.z * 0.1 * k)
      : new THREE.Vector3(head.x + dir.x * 0.08 * k, head.y + 0.55 * k, head.z + dir.z * 0.08 * k);
    look = facing(dir.x, dir.z);
  } else if (seat?.kind === 'chair') {
    const front = new THREE.Vector3(0, 0, -1).applyQuaternion(
        seatHit.root.getWorldQuaternion(new THREE.Quaternion()),
      ),
      centre = seatHit.root.getWorldPosition(new THREE.Vector3());
    eye = new THREE.Vector3(centre.x, 1.23 * k, centre.z);
    look = facing(front.x, front.z);
  } else if (isSofa(seatHit.id)) {
    const alv = seatHit.id === 'sofa3',
      salt = seatHit.id === 'sofasalt',
      z = Math.max(4.89, Math.min(alv ? 6.39 : salt ? 6.46 : 6.56, local.z));
    if (lying && state.livingLayout === 'vabed') {
      // Cama desplegada frontalmente: cabeza hacia la pared del baño, pies hacia la tele.
      eye = world(3.98, 0.66, Math.max(5.1, Math.min(6.28, local.z)));
      look = facing(-1, 0);
      tilt = 0.2;
    } else if (lying && ['bed', 'nalbed', 'alvbed', 'eabed'].includes(state.livingLayout)) {
      // Hecho cama: se duerme a lo largo del sofá, con la cabeza en el extremo más cercano.
      const headNorth = local.z < (alv ? 5.63 : 5.715);
      eye = world(3.9, alv ? 0.58 : 0.62, headNorth ? 4.95 : alv ? 6.31 : 6.48);
      look = facing(0, headNorth ? 1 : -1);
      tilt = 0.3;
    } else {
      // Espalda en el respaldo; recostado, la cabeza baja y se va hacia atrás.
      eye = world(lying ? 4.28 : alv ? 4.15 : salt ? 4.04 : 4.22, lying ? 0.9 : alv ? 1.16 : salt ? 1.19 : 1.2, z);
      look = facing(-1, 0);
      tilt = lying ? 0.02 : -0.04;
    }
  } else {
    // Puf o silla de suelo: en el punto tocado, de cara a la pared de la tele.
    eye = new THREE.Vector3(at.x, (seatHit.id === 'floorchair' ? 0.85 : 1.16) * k, at.z);
    look = facing(-1, 0);
  }
  posture = { x: eye.x, y: eye.y, z: eye.z };
  yaw = look;
  pitch = tilt;
  walker.stop();
  avatar.visible = false; // el cuerpo se queda donde estabas de pie: no debe verse delante
  showProduct(null);
  document.body.classList.add('seated');
  $('standUp').hidden = false;
}
function standUp() {
  posture = null;
  avatar.visible = true;
  document.body.classList.remove('seated');
  $('standUp').hidden = true;
  yaw = walker.yaw;
  pitch = -0.1;
}
function stepWalk(dt) {
  if (posture) {
    if (['ArrowUp', 'ArrowDown', 'KeyW', 'KeyS', 'KeyA', 'KeyD'].some((key) => keys.has(key))) standUp();
    else {
      camera.position.set(posture.x, posture.y, posture.z);
      camera.rotation.set(pitch, yaw, 0, 'YXZ');
      return;
    }
  }
  if (walkPaused || $('evidence').open) {
    walker.stop();
    return;
  }
  const turn =
    (keys.has('ArrowLeft') || keys.has('KeyQ') ? 1 : 0) -
    (keys.has('ArrowRight') || keys.has('KeyE') ? 1 : 0);
  const forward =
      (keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0) - (keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0),
    side = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
  walker.yaw = yaw;
  walker.update(dt, { forward, side, turn, slow: keys.has('ShiftLeft') || keys.has('ShiftRight') }, canStand);
  yaw = walker.yaw;
  const motion = true,
    offset = motion ? walker.sway : 0;
  camera.position.set(walker.x, motion ? walker.eyeY : EYE_HEIGHT, walker.z);
  const sx = walker.x + Math.cos(yaw) * offset,
    sz = walker.z - Math.sin(yaw) * offset;
  if (canStand(sx, sz)) {
    camera.position.x = sx;
    camera.position.z = sz;
  }
  camera.rotation.set(pitch, yaw, motion ? walker.roll : 0, 'YXZ');
  updateAvatar();
}

// ───────────────────────────── Teclado, ratón y táctil ─────────────────────────────
function typing(e) {
  return /INPUT|SELECT|TEXTAREA|BUTTON/.test(e.target.tagName);
}
document.addEventListener('keydown', (e) => {
  if (!inside || typing(e) || $('evidence').open) return;
  if (
    [
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
      'KeyW',
      'KeyA',
      'KeyS',
      'KeyD',
      'KeyQ',
      'KeyE',
      'ShiftLeft',
      'ShiftRight',
    ].includes(e.code)
  ) {
    e.preventDefault();
    unlockAudio();
    keys.add(e.code);
  }
  if (e.code === 'Escape') {
    keys.clear();
    walkPaused = true;
    walker.stop();
    $('walkMessage').textContent = 'En pausa · pulsa en la imagen para continuar';
  }
});
document.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => {
  keys.clear();
  walker.stop();
  dragging = false;
});
document.addEventListener('pointerlockchange', () => {
  keys.clear();
  if (!document.pointerLockElement) dragging = false;
});
document.addEventListener('visibilitychange', () => {
  keys.clear();
  walker.stop();
  lastTime = performance.now();
});
let lookPointer = null,
  lookX = 0,
  lookY = 0,
  pinchAt = 0;
// Pellizco con dos dedos en el recorrido: acerca o aleja la imagen (zoom óptico, de 25° a 80°).
{
  const fingers = new Map();
  let startGap = 0,
    startFov = 65;
  const gap = () => {
    const [a, b] = [...fingers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  renderer.domElement.addEventListener('pointerdown', (e) => {
    if (!inside || e.pointerType !== 'touch') return;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size === 2) {
      startGap = gap();
      startFov = camera.fov;
      dragging = false;
      try {
        renderer.domElement.setPointerCapture(e.pointerId);
      } catch {}
    }
  });
  document.addEventListener('pointermove', (e) => {
    if (!fingers.has(e.pointerId)) return;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size !== 2 || !startGap) return;
    pinchAt = performance.now();
    camera.fov = Math.max(25, Math.min(80, (startFov * startGap) / gap()));
    camera.updateProjectionMatrix();
  });
  const lift = (e) => {
    if (!fingers.delete(e.pointerId)) return;
    startGap = 0;
    // Al soltar un dedo, el que queda no debe dar un salto de cámara ni contar como toque.
    lookPointer = null;
    dragging = false;
    if (fingers.size) pinchAt = performance.now();
  };
  document.addEventListener('pointerup', lift);
  document.addEventListener('pointercancel', lift);
}
renderer.domElement.addEventListener('pointerdown', (e) => {
  if (!inside || lookPointer !== null) return;
  lookPointer = e.pointerId;
  lookX = e.clientX;
  lookY = e.clientY;
  unlockAudio();
  walkPaused = false;
  dragging = true;
  renderer.domElement.focus();
  renderer.domElement.setPointerCapture(e.pointerId);
  $('walkMessage').textContent = '↑ ↓ avanzar / retroceder · ← → girar · arrastra para mirar';
});
renderer.domElement.tabIndex = 0;
const endLook = (e) => {
  if (e.pointerId === lookPointer) {
    lookPointer = null;
    dragging = false;
  }
};
renderer.domElement.addEventListener('pointerup', endLook);
renderer.domElement.addEventListener('pointercancel', endLook);
renderer.domElement.addEventListener('lostpointercapture', endLook);
document.addEventListener('pointermove', (e) => {
  if (!inside) return;
  const locked = document.pointerLockElement === renderer.domElement;
  if (!locked && (!dragging || e.pointerId !== lookPointer)) return;
  if (performance.now() - pinchAt < 120) return;
  const dx = locked ? e.movementX : e.clientX - lookX,
    dy = locked ? e.movementY : e.clientY - lookY;
  lookX = e.clientX;
  lookY = e.clientY;
  yaw -= dx * 0.0025;
  pitch = Math.max(-1.5, Math.min(1.35, pitch - dy * 0.0025));
});
$('exitWalk').onclick = overview;
$('walkRoom').onchange = (e) => {
  enterWalk(e.target.value);
  e.target.blur();
};
$('lockMouse').onclick = async () => {
  try {
    await renderer.domElement.requestPointerLock();
    renderer.domElement.focus();
    walkPaused = false;
  } catch {
    $('walkMessage').textContent = 'Arrastra sobre la imagen para mirar; flechas para caminar.';
  }
};
$('fullscreen').onclick = async () => {
  try {
    if (!document.fullscreenElement) await $('viewport').requestFullscreen();
    else await document.exitFullscreen();
    renderer.domElement.focus();
  } catch {
    $('walkMessage').textContent = 'Puedes ampliar la ventana con F11.';
  }
};
for (const b of document.querySelectorAll('[data-walk-key]')) {
  b.onpointerdown = (e) => {
    e.preventDefault();
    unlockAudio();
    walkPaused = false;
    keys.add(b.dataset.walkKey);
    b.setPointerCapture(e.pointerId);
  };
  b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => keys.delete(b.dataset.walkKey);
}

// ───────────────────────────── Controles de la interfaz ─────────────────────────────
$('orbit').onclick = overview;
$('top').onclick = top;
$('room').onchange = focusRoom;
$('inside').onclick = () => enterWalk($('room').value);
for (const key of ['scale', 'walls']) {
  $(key).value = state[key];
  $(key).oninput = (e) => {
    state[key] = Number(e.target.value);
    build();
  };
}
for (const key of ['furniture', 'labels']) {
  $(key).checked = state[key];
  $(key).onchange = (e) => {
    state[key] = e.target.checked;
    build();
  };
}
// En el recorrido, el panel de disposiciones muestra solo las de la estancia donde estás.
const ROOM_NAMES = {
  living: 'Salón',
  bed1: 'Dormitorio 1',
  bed2: 'Dormitorio 2',
  kitchen: 'Cocina',
  bath: 'Baño',
  balcony: 'Balcón',
};
function roomAt(wx, wz) {
  const k = state.scale / 100,
    x = wx / k + 3.19,
    z = wz / k + 3.62;
  if (z < -0.06 && x < 2.7) return 'balcony';
  if (z < 3.77) return x < 2.77 ? 'bed1' : x < 4.97 ? 'bed2' : 'kitchen';
  return x > 4.4 && z > 4.82 ? 'bath' : 'living';
}
let menuRoom = null;
function showRoomMenu() {
  const room = roomAt(walker.x, walker.z);
  if (room === menuRoom) return;
  menuRoom = room;
  let any = false;
  for (const el of document.querySelectorAll('.layout-group')) {
    el.hidden = el.dataset.room !== room;
    any ||= !el.hidden;
  }
  // El menú solo aparece donde hay algo que elegir; el nombre de la estancia ya está arriba.
  $('roomMenuTitle').textContent = 'Distribución';
  document.querySelector('.walking-options').hidden = !any;
  $('noLayouts').hidden = any;
}
// Cada estancia con varias disposiciones tiene un desplegable en el panel lateral y un grupo de
// botones en el recorrido; los dos salen de la misma lista y se mantienen sincronizados.
const layoutGroups = [
  {
    key: 'livingLayout',
    list: LAYOUTS,
    select: 'livingLayoutPlan',
    buttons: 'layoutButtons',
    note: 'layoutNote',
    start: 'livingDecor',
  },
  {
    key: 'bed1Layout',
    list: BED1_LAYOUTS,
    select: 'bed1LayoutPlan',
    buttons: 'bed1Buttons',
    note: 'bed1Note',
    start: 'bed1',
  },
];
function showLayout() {
  for (const group of layoutGroups) {
    $(group.select).value = state[group.key];
    for (const b of $(group.buttons).children)
      b.classList.toggle('active', b.dataset.layout === state[group.key]);
    $(group.note).textContent = group.list.find((l) => l.id === state[group.key]).note;
  }
}
function setLayout(id, group = layoutGroups[0]) {
  if (group.key === 'livingLayout') delete openState['ulisse-lift'];
  state[group.key] = id;
  state.furniture = true;
  $('furniture').checked = true;
  showLayout();
  build();
  if (inside && !canStand(walker.x, walker.z)) enterWalk(group.start);
}
for (const group of layoutGroups) {
  for (const { id, name } of group.list) {
    $(group.select).append(new Option(name, id));
    const button = document.createElement('button');
    button.dataset.layout = id;
    button.textContent = name;
    button.onclick = () => {
      setLayout(id, group);
      button.blur();
      if (inside) renderer.domElement.focus({ preventScroll: true });
    };
    $(group.buttons).append(button);
  }
  $(group.select).onchange = (e) => {
    setLayout(e.target.value, group);
    e.target.blur();
  };
}
showLayout();
// Lista de medidas pendientes: solo recuerda qué se ha marcado ya.
for (const input of document.querySelectorAll('[data-measure]')) {
  input.checked = Boolean(state.measured[input.dataset.measure]);
  input.onchange = () => {
    state.measured[input.dataset.measure] = input.checked;
    persist();
  };
}
$('palette').value = state.palette;
$('palette').onchange = (e) => {
  state.palette = e.target.value;
  build();
};
$('calibrate').onclick = () => {
  state.scale = Math.sqrt(38.69 / BASE_AREA) * 100;
  $('scale').value = state.scale;
  build();
};
$('reset').onclick = () => {
  Object.assign(state, defaults, { measured: state.measured });
  for (const key of ['scale', 'walls', 'palette']) $(key).value = state[key];
  for (const key of ['furniture', 'labels']) $(key).checked = state[key];
  showLayout();
  $('room').value = 'all';
  overview();
};
$('sources').onclick = () => {
  keys.clear();
  walker.stop();
  $('evidence').showModal();
};
$('closeEvidence').onclick = () => $('evidence').close();
const labels = rooms.map((r) => {
  let el = document.createElement('button');
  el.className = 'room-label';
  el.onclick = () => {
    $('room').value = r.id;
    focusRoom();
  };
  $('labelsLayer').append(el);
  return { r, el };
});
const size = () => {
  const { width, height } = $('canvasHost').getBoundingClientRect();
  renderer.setSize(width, height);
  const oldAspect = camera.aspect;
  camera.aspect = width / height;
  if (!inside && $('room').value === 'all' && mode === 'orbit') {
    const ratio = Math.max(1, 1.05 / camera.aspect) / Math.max(1, 1.05 / oldAspect);
    camera.position.sub(controls.target).multiplyScalar(ratio).add(controls.target);
  }
  camera.updateProjectionMatrix();
};
new ResizeObserver(size).observe($('canvasHost'));
size();
enterWalk('livingDecor');

// ───────────────────────────── Compra del salón y ficha de mueble ─────────────────────────────
{
  const listed = PRODUCTS.filter((p) => !p.optional),
    total = listed.reduce((sum, p) => sum + lineTotal(p), 0);
  $('shoppingTotal').textContent = euro(Math.round(total));
  for (const seller of [...new Set(listed.map((p) => p.seller))]) {
    const items = listed.filter((p) => p.seller === seller);
    const title = document.createElement('h3');
    title.textContent = `${seller} · ${euro(items.reduce((sum, p) => sum + lineTotal(p), 0))}`;
    const list = document.createElement('ul');
    for (const p of items) {
      const li = document.createElement('li'),
        link = document.createElement('a'),
        price = document.createElement('span'),
        detail = document.createElement('small');
      link.href = p.url;
      link.target = '_blank';
      link.rel = 'noopener';
      link.textContent = (p.qty ? `${p.qty} × ` : '') + p.name;
      price.textContent = p.price === 0 && /comprado/i.test(p.seller) ? 'Comprado' : euro(lineTotal(p));
      detail.textContent = [p.room, p.dims, p.qty ? `${euro(p.price)} cada uno` : '', p.note]
        .filter(Boolean)
        .join(' · ');
      li.append(link, price, detail);
      list.append(li);
    }
    $('shoppingList').append(title, list);
  }
}
function showProduct(id) {
  const p = PRODUCTS.find((x) => x.id === id);
  $('productCard').hidden = !p;
  if (!p) cardToggle = null;
  const seat = p && inside && seatHit && seatHit.id === id,
    sit = seat && canSit(seatHit),
    lie = seat && canLie(seatHit),
    toggle = p && cardToggle;
  $('sitHere').hidden = !sit;
  $('lieHere').hidden = !lie;
  $('toggleHere').hidden = !toggle;
  if (toggle) $('toggleHere').textContent = toggleLabel(cardToggle);
  $('productActions').hidden = !(sit || lie || toggle);
  $('productCard').dataset.product = p ? id : '';
  if (!p) return;
  $('productName').textContent = p.name;
  $('productSeller').textContent = p.seller;
  $('productPrice').textContent =
    p.price === 0 && /comprado/i.test(p.seller)
      ? 'Comprado'
      : p.qty
        ? `${euro(p.price)} cada uno · ${p.qty} uds. ${euro(lineTotal(p))}`
        : euro(p.price);
  $('productDims').textContent = [p.dims, p.note].filter(Boolean).join(' · ');
  $('productLink').href = p.url;
  $('productLink').textContent = `Ver en ${p.seller} ↗`;
}
$('productClose').onclick = () => showProduct(null);
// Un clic sin arrastrar sobre un mueble abre su ficha, tanto en la maqueta como en el recorrido.
{
  const raycaster = new THREE.Raycaster(),
    canvas = renderer.domElement;
  let down = null;
  canvas.addEventListener('pointerdown', (e) => {
    down = { x: e.clientX, y: e.clientY };
  });
  // Se usa `click` y no `pointerup`: en pantallas táctiles un toque corto llega siempre como
  // clic, aunque el navegador no entregue el par pulsar/soltar. Con ratón, un arrastre también
  // acaba en clic, así que se descarta si el puntero se movió.
  canvas.addEventListener('click', (e) => {
    if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return;
    down = null;
    if (performance.now() - pinchAt < 350) return;
    const rect = canvas.getBoundingClientRect(),
      point = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1,
      );
    raycaster.setFromCamera(point, camera);
    // Visible de verdad: ni la pieza ni ningún grupo que la contenga están ocultos (la silla
    // plegable desplegada, por ejemplo, sigue en la escena pero oculta mientras está recogida).
    const shown = (o) => {
      for (; o; o = o.parent) if (!o.visible) return false;
      return true;
    };
    const hit = raycaster.intersectObject(model, true).find((h) => shown(h.object));
    let productId = null,
      toggleId = null;
    for (let o = hit && hit.object; o && o !== model; o = o.parent) {
      productId ??= o.userData.product;
      toggleId ??= o.userData.toggleId;
    }
    // Si lo tocado tiene ficha, no se abre ni se enciende solo: la ficha ofrece cada acción por
    // separado (abrir, sentarse, tumbarse). Así tocar una cama para sentarte no levanta el
    // canapé. Lo que no tiene ficha (puertas, persianas, lámparas) responde al toque directo.
    if (toggleId && !productId) toggleInteractive(toggleId);
    cardToggle = productId ? toggleId : null;
    let seatRoot = null;
    for (let o = hit && hit.object; o && o !== model; o = o.parent) if (o.userData.seat) seatRoot ??= o;
    seatHit =
      hit && SEATS.includes(productId)
        ? { id: productId, point: hit.point.clone(), root: seatRoot, toggle: toggleId }
        : null;
    showProduct(productId);
  });
}

// ───────────────────────────── Bucle de render ─────────────────────────────
let qualityTime = 0,
  qualityFrames = 0,
  qualityScale = Math.min(devicePixelRatio, 1.25);
function animate(time = 0) {
  requestAnimationFrame(animate);
  const dt = Math.min((time - lastTime) / 1000, 0.25);
  lastTime = time;
  qualityTime += dt;
  qualityFrames++;
  if (qualityTime > 2) {
    const fps = qualityFrames / qualityTime;
    if (fps < 28 && qualityScale > 0.65) {
      qualityScale = Math.max(0.65, qualityScale - 0.15);
      renderer.setPixelRatio(qualityScale);
      size();
    } else if (fps > 50 && qualityScale < Math.min(devicePixelRatio, 1.25)) {
      // Si vuelve a ir sobrado (por ejemplo, al apagar luces), recupera nitidez poco a poco.
      qualityScale = Math.min(devicePixelRatio, 1.25, qualityScale + 0.15);
      renderer.setPixelRatio(qualityScale);
      size();
    }
    qualityTime = 0;
    qualityFrames = 0;
  }
  if (inside) stepWalk(dt);
  else controls.update();
  animateInteractives(dt);
  if (inside) showRoomMenu();
  renderer.render(scene, camera);
  const w = $('canvasHost').clientWidth,
    h = $('canvasHost').clientHeight;
  for (const { r, el } of labels) {
    if (inside) {
      el.hidden = true;
      continue;
    }
    const p = world(r.x, 0.16, r.z).project(camera);
    el.hidden = !state.labels || inside || p.z > 1 || p.z < -1 || Math.abs(p.x) > 1 || Math.abs(p.y) > 1;
    el.style.left = `${((p.x + 1) * w) / 2}px`;
    el.style.top = `${((1 - p.y) * h) / 2}px`;
    const area = r.area * (state.scale / 100) ** 2;
    el.innerHTML = `${r.name}<small>≈ ${area.toFixed(1)} m²</small>`;
  }
}
animate();
window.homestudioDebug = {
  // Para pruebas: orienta la mirada del recorrido (cabeceo y giro, en radianes).
  look: (newPitch, newYaw) => {
    pitch = newPitch;
    yaw = walker.yaw = newYaw;
  },
  solarState,
  sunClear,
  state,
  rooms,
  baseArea: BASE_AREA,
  scene,
  renderer,
  camera,
  controls,
  enterWalk,
  setLayout,
  layoutGroups,
  toggleInteractive,
  get interactives() {
    return interactives;
  },
  canStand,
  world,
  get mats() {
    return mats;
  },
  get model() {
    return model;
  },
  get colliders() {
    return colliders;
  },
  get inside() {
    return inside;
  },
  get yaw() {
    return yaw;
  },
  eyeHeight: EYE_HEIGHT,
  walker,
  daylight,
  solarState,
  updateDaylight,
};

for (const panel of document.querySelectorAll('.walking-options,.daylight-panel'))
  panel.addEventListener('toggle', () => {
    // En pantallas pequeñas un menú abierto ocupa casi todo: se cierra la ficha de producto.
    if (panel.open) showProduct(null);
    if (panel.open)
      for (const other of document.querySelectorAll('.walking-options,.daylight-panel'))
        if (other !== panel) other.open = false;
  });
// En pantallas pequeñas el menú de la estancia empieza recogido (tapaba media imagen) y un botón
// sobre la maqueta lleva directo al recorrido; al volver a la maqueta se cierra la ficha abierta.
if (matchMedia('(max-width: 850px), (pointer: coarse)').matches)
  document.querySelector('.walking-options').open = false;
$('insideQuick').onclick = () => $('inside').click();
$('exitWalk').addEventListener('click', () => showProduct(null));
// Mantener pulsada una flecha o la imagen no debe abrir el menú contextual del navegador.
for (const el of [renderer.domElement, ...document.querySelectorAll('[data-walk-key]')])
  el.addEventListener('contextmenu', (e) => e.preventDefault());
$('sitHere').onclick = () => takeSeat(false);
$('lieHere').onclick = () => takeSeat(true);
$('standUp').onclick = standUp;
$('exitWalk').addEventListener('click', () => {
  posture = null;
  document.body.classList.remove('seated');
  $('standUp').hidden = true;
});
$('toggleHere').onclick = () => {
  if (!cardToggle) return;
  const id = cardToggle;
  toggleInteractive(id);
  // La ficha sigue abierta con el botón al revés y, si procede, sin «Sentarse» (arcón abierto).
  cardToggle = id;
  showProduct($('productCard').dataset.product);
};
