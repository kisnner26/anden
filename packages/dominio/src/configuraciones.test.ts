import { describe, expect, it } from 'vitest';

import { PLANOS, asientosDe } from './configuraciones';
import { esquemaAsiento } from './esquemas';
import { CONFIGURACIONES_BUS, type ConfiguracionBus } from './tipos';

const TOTAL: Record<ConfiguracionBus, number> = {
  micro15: 15,
  coaster26: 26,
  bus45: 45,
  yutong19: 19,
};

describe.each(CONFIGURACIONES_BUS)('configuración %s', (configuracion) => {
  const plano = PLANOS[configuracion];
  const asientos = asientosDe(configuracion);

  it('tiene exactamente su número de asientos', () => {
    expect(asientos).toHaveLength(TOTAL[configuracion]);
  });

  it('numera de 1 a n sin huecos ni repetidos', () => {
    expect(asientos.map((asiento) => asiento.numero)).toEqual(
      Array.from({ length: asientos.length }, (_, i) => i + 1),
    );
  });

  it('numera de arriba abajo y de izquierda a derecha, salvo los reclinables', () => {
    const fijos = asientos.filter((a) => a.tipo !== 'reclinable');
    const posiciones = fijos
      .filter((a) => a.fila < plano.length - 1)
      .map((a) => a.fila * 100 + a.columna);
    expect(posiciones).toEqual([...posiciones].sort((a, b) => a - b));
  });

  it('pone cada asiento sobre una casilla de asiento, sin repetir posición', () => {
    const vistos = new Set<string>();
    for (const { fila, columna } of asientos) {
      expect(['asiento', 'reclinable']).toContain(plano[fila]?.[columna]);
      vistos.add(`${fila}:${columna}`);
    }
    expect(vistos.size).toBe(asientos.length);
  });

  it('tiene todas las filas del mismo ancho, un volante y una puerta', () => {
    const ancho = plano[0]?.length ?? 0;
    expect(plano.every((fila) => fila.length === ancho)).toBe(true);
    expect(plano.flat().filter((c) => c === 'volante')).toHaveLength(1);
    expect(plano.flat().filter((c) => c === 'puerta').length).toBeGreaterThan(
      0,
    );
  });

  it('produce asientos que cumplen el esquema del dominio', () => {
    for (const asiento of asientos) {
      expect(esquemaAsiento.safeParse(asiento).success).toBe(true);
    }
  });

  it('deja los preferenciales solo en las dos primeras filas con asientos', () => {
    const filasConAsientos = [...new Set(asientos.map((a) => a.fila))].sort(
      (a, b) => a - b,
    );
    const filasPreferenciales = filasConAsientos.slice(0, 2);

    for (const asiento of asientos) {
      const esPreferencial = asiento.tipo === 'preferencial';
      expect(esPreferencial).toBe(filasPreferenciales.includes(asiento.fila));
    }
  });

  it('marca ventana en los bordes y pasillo en el resto', () => {
    const ultima = (plano[0]?.length ?? 1) - 1;
    for (const asiento of asientos) {
      if (asiento.tipo === 'preferencial' || asiento.tipo === 'reclinable') {
        continue;
      }
      const enBorde = asiento.columna === 0 || asiento.columna === ultima;
      expect(asiento.tipo).toBe(enBorde ? 'ventana' : 'pasillo');
    }
  });
});

describe('asientosDe', () => {
  it('en la coaster de 26 los asientos 1 a 5 son preferenciales', () => {
    const preferenciales = asientosDe('coaster26')
      .filter((a) => a.tipo === 'preferencial')
      .map((a) => a.numero);
    expect(preferenciales).toEqual([1, 2, 3, 4, 5]);
  });

  it('en la coaster de 26 el 9 es de ventana, el 8 junto al pasillo y el 24 del medio de atrás son de pasillo', () => {
    const coaster = asientosDe('coaster26');
    expect(coaster.find((a) => a.numero === 9)?.tipo).toBe('ventana');
    expect(coaster.find((a) => a.numero === 8)?.tipo).toBe('pasillo');
    expect(coaster.find((a) => a.numero === 24)?.tipo).toBe('pasillo');
  });

  it('devuelve una copia nueva en cada llamada', () => {
    expect(asientosDe('micro15')).not.toBe(asientosDe('micro15'));
  });
});

describe('la Yutong V6 de 19 pasajeros', () => {
  const asientos = asientosDe('yutong19');
  const porNumero = (n: number) => asientos.find((a) => a.numero === n);
  const enFila = (fila: number) => asientos.filter((a) => a.fila === fila);

  it('tiene 19 asientos de pasajero y un volante para el chofer', () => {
    expect(asientos).toHaveLength(19);
    expect(PLANOS.yutong19.flat().filter((c) => c === 'volante')).toHaveLength(
      1,
    );
  });

  it('adelante hay dos copilotos junto al volante, que son los asientos 1 y 2', () => {
    expect(enFila(0).map((a) => a.numero)).toEqual([1, 2]);
    expect(PLANOS.yutong19[0]?.[0]).toBe('volante');
  });

  it('las cuatro filas de la izquierda tienen dos asientos juntos cada una', () => {
    for (const fila of [1, 2, 3, 4]) {
      const izquierda = enFila(fila).filter((a) => a.columna <= 1);
      expect(izquierda).toHaveLength(2);
    }
  });

  it('las filas 2, 3 y 4 tienen un asiento reclinable hacia el pasillo y la primera no', () => {
    const reclinables = asientos.filter((a) => a.tipo === 'reclinable');
    expect(reclinables.map((a) => a.fila)).toEqual([2, 3, 4]);
    expect(reclinables.every((a) => a.columna === 2)).toBe(true);
    expect(enFila(1).some((a) => a.tipo === 'reclinable')).toBe(false);
  });

  it('a la derecha hay solo dos asientos, uno detrás del otro', () => {
    const derecha = asientos.filter(
      (a) => a.columna === 3 && a.fila >= 1 && a.fila <= 4,
    );
    expect(derecha).toHaveLength(2);
    expect(derecha[1]!.fila - derecha[0]!.fila).toBe(1);
  });

  it('la puerta queda a la derecha, delante de esos dos asientos', () => {
    const puertas = PLANOS.yutong19.flatMap((celdas, fila) =>
      celdas.flatMap((celda, columna) =>
        celda === 'puerta' ? [{ columna, fila }] : [],
      ),
    );
    expect(puertas.every((p) => p.columna === 3)).toBe(true);
    const primeraDerecha = Math.min(
      ...asientos
        .filter((a) => a.columna === 3 && a.fila >= 1 && a.fila <= 4)
        .map((a) => a.fila),
    );
    expect(puertas.every((p) => p.fila < primeraDerecha)).toBe(true);
  });

  it('al fondo hay una banca de cuatro asientos juntos, los números 16 a 19', () => {
    const fondo = enFila(5);
    expect(fondo.map((a) => a.numero)).toEqual([16, 17, 18, 19]);
    expect(fondo.map((a) => a.columna)).toEqual([0, 1, 2, 3]);
  });

  it('los copilotos y la primera fila son preferenciales y el resto no', () => {
    const preferenciales = asientos
      .filter((a) => a.tipo === 'preferencial')
      .map((a) => a.numero);
    expect(preferenciales).toEqual([1, 2, 3, 4]);
  });

  it('los asientos reclinables son el 13, el 14 y el 15', () => {
    expect([13, 14, 15].map((n) => porNumero(n)?.tipo)).toEqual([
      'reclinable',
      'reclinable',
      'reclinable',
    ]);
  });

  it('las ventanas son los extremos de las filas y de la banca de atrás', () => {
    expect(porNumero(5)?.tipo).toBe('ventana');
    expect(porNumero(11)?.tipo).toBe('ventana');
    expect(porNumero(16)?.tipo).toBe('ventana');
    expect(porNumero(19)?.tipo).toBe('ventana');
    expect(porNumero(17)?.tipo).toBe('pasillo');
  });

  it('los dos asientos sueltos de la derecha son el 7 y el 10, junto a las filas 2 y 3', () => {
    expect(
      [porNumero(7), porNumero(10)].map((a) => [a?.fila, a?.columna]),
    ).toEqual([
      [2, 3],
      [3, 3],
    ]);
  });

  it('la fila 4 no tiene asiento suelto a la derecha', () => {
    expect(enFila(4).some((a) => a.columna === 3)).toBe(false);
  });

  it('los reclinables 13, 14 y 15 van en las filas 2, 3 y 4, junto al pasillo', () => {
    expect(
      [13, 14, 15].map((n) => [porNumero(n)?.fila, porNumero(n)?.columna]),
    ).toEqual([
      [2, 2],
      [3, 2],
      [4, 2],
    ]);
  });

  it('los reclinables se numeran después de las filas y antes de la banca del fondo', () => {
    const ultimoFijo = Math.max(
      ...asientos
        .filter((a) => a.tipo !== 'reclinable' && a.fila < 5)
        .map((a) => a.numero),
    );
    const reclinables = asientos
      .filter((a) => a.tipo === 'reclinable')
      .map((a) => a.numero);
    expect(ultimoFijo).toBe(12);
    expect(reclinables).toEqual([13, 14, 15]);
    expect(Math.min(...enFila(5).map((a) => a.numero))).toBe(16);
  });

  it('las filas se numeran de dos en dos: 3 y 4, 5 y 6, 8 y 9, 11 y 12', () => {
    expect(
      [1, 2, 3, 4].map((f) =>
        enFila(f)
          .filter((a) => a.columna <= 1)
          .map((a) => a.numero),
      ),
    ).toEqual([
      [3, 4],
      [5, 6],
      [8, 9],
      [11, 12],
    ]);
  });
});
