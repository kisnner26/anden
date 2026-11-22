import type { EstadoAsiento } from '@anden/dominio';
import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { MapaAsientos } from './MapaAsientos';

const ESTADOS = new Map<number, EstadoAsiento>([
  [2, 'vendido'],
  [6, 'retenido'],
]);

describe('MapaAsientos', () => {
  it('dibuja los 26 asientos de la coaster', async () => {
    const pantalla = await render(
      <MapaAsientos
        alElegir={() => undefined}
        configuracion="coaster26"
        elegidos={[]}
        estados={ESTADOS}
      />,
    );
    expect(pantalla.getAllByLabelText(/^Asiento \d+,/)).toHaveLength(26);
  });

  it('avisa el número del asiento libre que se presiona', async () => {
    const alElegir = jest.fn();
    const pantalla = await render(
      <MapaAsientos
        alElegir={alElegir}
        configuracion="coaster26"
        elegidos={[]}
        estados={ESTADOS}
      />,
    );
    await fireEvent.press(pantalla.getByLabelText('Asiento 8, pasillo, libre'));
    expect(alElegir).toHaveBeenCalledWith(8);
  });

  it('no deja elegir un asiento vendido ni uno apartado', async () => {
    const alElegir = jest.fn();
    const pantalla = await render(
      <MapaAsientos
        alElegir={alElegir}
        configuracion="coaster26"
        elegidos={[]}
        estados={ESTADOS}
      />,
    );
    await fireEvent.press(
      pantalla.getByLabelText('Asiento 2, preferencial, vendido'),
    );
    await fireEvent.press(
      pantalla.getByLabelText('Asiento 6, ventana, apartado'),
    );
    expect(alElegir).not.toHaveBeenCalled();
  });

  it('marca como tuyo el asiento elegido', async () => {
    const pantalla = await render(
      <MapaAsientos
        alElegir={() => undefined}
        configuracion="coaster26"
        elegidos={[9]}
        estados={ESTADOS}
      />,
    );
    expect(
      pantalla.getByLabelText('Asiento 9, ventana, tuyo').props
        .accessibilityState,
    ).toMatchObject({ selected: true });
  });

  it('dibuja la puerta una sola vez aunque ocupe dos celdas', async () => {
    const pantalla = await render(
      <MapaAsientos
        alElegir={() => undefined}
        configuracion="coaster26"
        elegidos={[]}
        estados={ESTADOS}
      />,
    );
    expect(pantalla.getAllByText('Puerta')).toHaveLength(1);
  });

  it('el número de un asiento vendido va tachado y el de uno apartado no', async () => {
    const pantalla = await render(
      <MapaAsientos
        alElegir={() => undefined}
        configuracion="coaster26"
        elegidos={[]}
        estados={ESTADOS}
      />,
    );
    const estiloDe = (numero: string) =>
      StyleSheet.flatten(pantalla.getByText(numero).props.style);
    expect(estiloDe('2').textDecorationLine).toBe('line-through');
    expect(estiloDe('6').textDecorationLine).toBeUndefined();
    expect(estiloDe('8').textDecorationLine).toBeUndefined();
  });

  it('las filas entran una tras otra: todos los asientos están dibujados', async () => {
    const pantalla = await render(
      <MapaAsientos
        alElegir={() => undefined}
        configuracion="coaster26"
        elegidos={[8]}
        estados={ESTADOS}
      />,
    );
    expect(
      pantalla.getByLabelText('Asiento 8, pasillo, tuyo').props
        .accessibilityState,
    ).toMatchObject({ selected: true });
  });

  it('los asientos junto al grupo lo dicen en su descripción', async () => {
    const pantalla = await render(
      <MapaAsientos
        alElegir={() => undefined}
        configuracion="coaster26"
        elegidos={[]}
        estados={ESTADOS}
        sugeridos={[5]}
      />,
    );
    expect(pantalla.getAllByLabelText(/junto a tu grupo/)).toHaveLength(1);
    expect(
      pantalla.getByLabelText(/^Asiento 5,.*junto a tu grupo/),
    ).toBeTruthy();
  });

  it('los asientos del lado del sol lo dicen y los ocupados no', async () => {
    const pantalla = await render(
      <MapaAsientos
        alElegir={() => undefined}
        configuracion="coaster26"
        elegidos={[]}
        estados={ESTADOS}
        soleados={[2, 3]}
      />,
    );
    // el 2 está vendido: no se marca; el 3 sí
    expect(pantalla.getAllByLabelText(/le pega el sol/)).toHaveLength(1);
    expect(pantalla.getByLabelText(/^Asiento 3,.*le pega el sol/)).toBeTruthy();
  });

  it('dibuja los 19 asientos de la Yutong V6', async () => {
    const pantalla = await render(
      <MapaAsientos
        alElegir={() => undefined}
        configuracion="yutong19"
        elegidos={[]}
        estados={new Map()}
      />,
    );
    expect(pantalla.getAllByLabelText(/^Asiento \d+,/)).toHaveLength(19);
  });

  it('anuncia como reclinables los asientos 13, 14 y 15 de la Yutong', async () => {
    const pantalla = await render(
      <MapaAsientos
        alElegir={() => undefined}
        configuracion="yutong19"
        elegidos={[]}
        estados={new Map()}
      />,
    );
    for (const n of [13, 14, 15]) {
      expect(
        pantalla.getByLabelText(`Asiento ${n}, reclinable, libre`),
      ).toBeTruthy();
    }
  });

  it('un asiento reclinable libre se puede elegir', async () => {
    const alElegir = jest.fn();
    const pantalla = await render(
      <MapaAsientos
        alElegir={alElegir}
        configuracion="yutong19"
        elegidos={[]}
        estados={new Map()}
      />,
    );
    await fireEvent.press(
      pantalla.getByLabelText('Asiento 14, reclinable, libre'),
    );
    expect(alElegir).toHaveBeenCalledWith(14);
  });
});
