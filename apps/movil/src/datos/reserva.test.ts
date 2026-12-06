import { codigoValido } from '@anden/dominio';
import { describe, expect, it } from '@jest/globals';

import { crearMuestra, VIAJE_BOACO } from './muestra';
import { crearReserva, ocupacionesDe, totalReserva } from './reserva';

const AHORA = new Date('2026-11-02T20:00:00.000Z');

function generador() {
  let paso = 0;
  return () => (paso++ % 31) / 31;
}

function reservar(
  asientos: number[],
  viajeId = VIAJE_BOACO,
  datos = crearMuestra(AHORA),
) {
  return crearReserva(
    datos,
    viajeId,
    asientos.map((asiento, indice) => ({
      asiento,
      nombre: `Pasajero ${indice + 1}`,
    })),
    AHORA,
    generador(),
  );
}

describe('crearReserva en grupo', () => {
  it('el boleto lleva el código del grupo para armar su avance', () => {
    const resultado = crearReserva(
      crearMuestra(AHORA),
      VIAJE_BOACO,
      [{ asiento: 8, nombre: 'Ana Ruiz' }],
      AHORA,
      generador(),
      { grupo: 'AB12CD34', plus: false, unidad: null },
    );
    expect(resultado.ok && resultado.valor[0]?.resumen.grupo).toBe('AB12CD34');
  });

  it('sin grupo el resumen no trae el campo', () => {
    const resultado = reservar([8]);
    expect(resultado.ok && 'grupo' in resultado.valor[0]!.resumen).toBe(false);
  });
});

describe('crearReserva', () => {
  it('marca en el resumen solo los boletos que son para otra persona', () => {
    const resultado = crearReserva(
      crearMuestra(AHORA),
      VIAJE_BOACO,
      [
        { asiento: 8, nombre: 'Ana Ruiz' },
        { asiento: 9, nombre: 'Luis Ruiz', paraOtro: true },
      ],
      AHORA,
      // con un azar fijo los dos códigos saldrían iguales y el generador no terminaría
      (() => {
        let n = 0;
        return () => (n += 0.137) % 1;
      })(),
    );
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    expect(resultado.valor[0]?.resumen.paraOtro).toBeUndefined();
    expect(resultado.valor[1]?.resumen.paraOtro).toBe(true);
  });

  it('arma un boleto vigente por pasajero con la tarifa oficial', () => {
    const resultado = reservar([8, 9]);
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    expect(resultado.valor).toHaveLength(2);
    for (const { boleto } of resultado.valor) {
      expect(boleto.estado).toBe('vigente');
      expect(boleto.precio).toBe(66);
    }
  });

  it('genera códigos válidos y distintos para cada boleto', () => {
    const resultado = reservar([8, 9, 12]);
    if (!resultado.ok) throw new Error('la reserva debía salir bien');
    const codigos = resultado.valor.map(({ boleto }) => boleto.codigo);
    expect(new Set(codigos).size).toBe(3);
    for (const codigo of codigos) expect(codigoValido(codigo)).toBe(true);
  });

  it('guarda el resumen con destino, placa, chofer y pago en efectivo', () => {
    const resultado = reservar([8]);
    if (!resultado.ok) throw new Error('la reserva debía salir bien');
    expect(resultado.valor[0]?.resumen).toMatchObject({
      choferNombre: 'Marvin Lanzas',
      destino: 'Boaco',
      metodoPago: 'efectivo-al-abordar',
      placa: 'M 222-114',
      servicio: 'ordinario',
    });
  });

  it('recorta el nombre y omite la cédula vacía', () => {
    const resultado = crearReserva(
      crearMuestra(AHORA),
      VIAJE_BOACO,
      [{ asiento: 8, cedula: '  ', nombre: '  Ana Ruiz ' }],
      AHORA,
      generador(),
    );
    if (!resultado.ok) throw new Error('la reserva debía salir bien');
    expect(resultado.valor[0]?.boleto.pasajero).toEqual({
      esMenorEnBrazos: false,
      nombre: 'Ana Ruiz',
    });
  });

  it('pide nombres si falta alguno o no hay pasajeros', () => {
    const datos = crearMuestra(AHORA);
    const sinNombre = crearReserva(
      datos,
      VIAJE_BOACO,
      [{ asiento: 8, nombre: ' ' }],
      AHORA,
      generador(),
    );
    expect(sinNombre).toEqual({ error: 'faltan-nombres', ok: false });
    const vacia = crearReserva(datos, VIAJE_BOACO, [], AHORA, generador());
    expect(vacia).toEqual({ error: 'faltan-nombres', ok: false });
  });

  it('rechaza un asiento ya vendido', () => {
    expect(reservar([2])).toEqual({ error: 'asiento-ocupado', ok: false });
  });

  it('rechaza más de seis asientos', () => {
    expect(reservar([1, 4, 7, 8, 9, 12, 13])).toEqual({
      error: 'maximo-6',
      ok: false,
    });
  });

  it('rechaza un viaje que ya salió por venta cerrada', () => {
    expect(reservar([7], 'via_1')).toEqual({
      error: 'venta-cerrada',
      ok: false,
    });
  });

  it('rechaza un viaje inexistente', () => {
    expect(reservar([8], 'via_x')).toEqual({
      error: 'viaje-inexistente',
      ok: false,
    });
  });

  it('avisa que no hay tarifa si el tarifario está vacío', () => {
    const datos = { ...crearMuestra(AHORA), tarifario: [] };
    expect(reservar([8], VIAJE_BOACO, datos)).toEqual({
      error: 'sin-tarifa',
      ok: false,
    });
  });
});

describe('ocupacionesDe', () => {
  it('convierte cada boleto en un asiento vendido de su viaje', () => {
    const resultado = reservar([8, 9]);
    if (!resultado.ok) throw new Error('la reserva debía salir bien');
    const ocupaciones = ocupacionesDe(resultado.valor);
    expect(ocupaciones.map((o) => o.asiento)).toEqual([8, 9]);
    expect(
      ocupaciones.every(
        (o) => o.estado === 'vendido' && o.viajeId === VIAJE_BOACO,
      ),
    ).toBe(true);
  });
});

describe('totalReserva', () => {
  it('multiplica la tarifa oficial por la cantidad de asientos', () => {
    const datos = crearMuestra(AHORA);
    expect(totalReserva(datos, VIAJE_BOACO, 3)).toEqual({
      total: 198,
      unitario: 66,
    });
  });

  it('es nulo sin asientos, sin viaje o sin tarifa', () => {
    const datos = crearMuestra(AHORA);
    expect(totalReserva(datos, VIAJE_BOACO, 0)).toBeNull();
    expect(totalReserva(datos, 'via_x', 2)).toBeNull();
    expect(
      totalReserva({ ...datos, tarifario: [] }, VIAJE_BOACO, 2),
    ).toBeNull();
  });
});

describe('reserva con Plus', () => {
  const pasajeros = [{ asiento: 8, nombre: 'Pasajero Uno' }];

  it('marca el boleto con el sello Plus y el vehículo elegido', () => {
    const resultado = crearReserva(
      crearMuestra(AHORA),
      VIAJE_BOACO,
      pasajeros,
      AHORA,
      generador(),
      { plus: true, unidad: 'nave' },
    );
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    expect(resultado.valor[0]?.resumen).toMatchObject({
      plus: true,
      unidadPlus: 'nave',
    });
  });

  it('sin Plus el boleto no lleva sello ni vehículo', () => {
    const resultado = crearReserva(
      crearMuestra(AHORA),
      VIAJE_BOACO,
      pasajeros,
      AHORA,
      generador(),
    );
    if (!resultado.ok) throw new Error('debía reservar');
    expect(resultado.valor[0]?.resumen.plus).toBeUndefined();
    expect(resultado.valor[0]?.resumen.unidadPlus).toBeUndefined();
  });

  it('una salida lejana solo la reserva quien tiene Plus', () => {
    const muestra = crearMuestra(AHORA);
    const salida = new Date(AHORA.getTime() + 6 * 86_400_000).toISOString();
    const datos = {
      ...muestra,
      viajes: muestra.viajes.map((viaje) =>
        viaje.id === VIAJE_BOACO ? { ...viaje, salida } : viaje,
      ),
    };
    const intento = (plus: boolean) =>
      crearReserva(datos, VIAJE_BOACO, pasajeros, AHORA, generador(), {
        plus,
        unidad: null,
      });
    expect(intento(false)).toEqual({ error: 'sin-plus-anticipado', ok: false });
    expect(intento(true).ok).toBe(true);
  });
});
