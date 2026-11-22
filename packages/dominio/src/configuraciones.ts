import type { Asiento, ConfiguracionBus, TipoAsiento } from './tipos';

/** una casilla del plano del bus visto desde arriba */
export type Celda =
  'asiento' | 'pasillo' | 'reclinable' | 'puerta' | 'volante' | 'vacio';

export type Plano = readonly (readonly Celda[])[];

const CODIGOS: Record<string, Celda> = {
  A: 'asiento',
  '.': 'pasillo',
  J: 'reclinable',
  P: 'puerta',
  V: 'volante',
  _: 'vacio',
};

/** convierte filas de texto (A asiento, J asiento reclinable, . pasillo, P puerta, V volante, _ vacío) en un plano */
function plano(filas: string[]): Plano {
  return filas.map((fila) =>
    [...fila].map((codigo) => {
      const celda = CODIGOS[codigo];
      if (!celda) throw new Error(`casilla desconocida en el plano: ${codigo}`);
      return celda;
    }),
  );
}

/** el frente del bus está en la primera fila; el volante queda a la izquierda */
export const PLANOS: Record<ConfiguracionBus, Plano> = {
  micro15: plano(['V__P', 'AA.A', 'AA.A', 'AA.A', 'AA.A', 'AA.A']),
  coaster26: plano([
    'VA_PP',
    'AA.AA',
    'AA.AA',
    'AA.AA',
    'AA.AA',
    'AA.AA',
    'AAAAA',
  ]),
  /**
   * la Yutong V6 de los interlocales, 19 pasajeros y el chofer, como en el croquis del bus real: adelante el volante y dos
   * copilotos; luego cuatro filas con dos asientos a la izquierda; un asiento reclinable hacia el pasillo en las filas 2, 3
   * y 4; dos asientos sueltos a la derecha, uno detrás del otro, junto a las filas 2 y 3; y al fondo una banca de cuatro
   */
  yutong19: plano(['VAA_', 'AA.P', 'AAJA', 'AAJA', 'AAJ_', 'AAAA']),
  bus45: plano([
    'V__PP',
    'AA.AA',
    'AA.AA',
    'AA.AA',
    'AA.AA',
    'AA.AA',
    'AA.AA',
    'AA.AA',
    'AA.AA',
    'AA.AA',
    'AA.AA',
    'AAAAA',
  ]),
};

/** filas con asientos, contadas desde el frente, que quedan como preferenciales */
const FILAS_PREFERENCIALES = 2;

/**
 * asientos de la configuración numerados desde 1, de arriba abajo y de izquierda a derecha. Los reclinables, si los hay,
 * se numeran después de los demás asientos y antes de los de la última fila (la banca del fondo), como en los buses reales.
 * preferencial: las primeras filas con asientos; reclinable: los asientos que se abren hacia el pasillo; ventana: las
 * columnas de los bordes; el resto, pasillo.
 */
export function asientosDe(configuracion: ConfiguracionBus): Asiento[] {
  const filas = PLANOS[configuracion];
  const ultimaColumna = (filas[0]?.length ?? 1) - 1;
  const encontrados: Omit<Asiento, 'numero'>[] = [];
  let filasConAsientos = 0;

  filas.forEach((celdas, fila) => {
    const enFila = celdas.some(
      (celda) => celda === 'asiento' || celda === 'reclinable',
    );
    if (enFila) filasConAsientos += 1;

    celdas.forEach((celda, columna) => {
      if (celda !== 'asiento' && celda !== 'reclinable') return;
      let tipo: TipoAsiento = 'pasillo';
      if (filasConAsientos <= FILAS_PREFERENCIALES) tipo = 'preferencial';
      else if (celda === 'reclinable') tipo = 'reclinable';
      else if (columna === 0 || columna === ultimaColumna) tipo = 'ventana';
      encontrados.push({ fila, columna, tipo });
    });
  });

  const hayReclinables = encontrados.some((a) => a.tipo === 'reclinable');
  const ultimaFila = Math.max(...encontrados.map((a) => a.fila));
  const ordenados = hayReclinables
    ? [
        ...encontrados.filter(
          (a) => a.tipo !== 'reclinable' && a.fila < ultimaFila,
        ),
        ...encontrados.filter((a) => a.tipo === 'reclinable'),
        ...encontrados.filter(
          (a) => a.tipo !== 'reclinable' && a.fila === ultimaFila,
        ),
      ]
    : encontrados;

  return ordenados.map((asiento, indice) => ({
    numero: indice + 1,
    ...asiento,
  }));
}
