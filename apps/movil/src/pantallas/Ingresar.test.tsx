import AsyncStorage from '@react-native-async-storage/async-storage';
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, waitFor } from '@testing-library/react-native';
import { Keyboard } from 'react-native';

import { ProveedorSesion } from '@/datos/ProveedorSesion';
import { renderPantalla } from '@/pruebas/render';
import { crearSesionLocal, type ServicioSesion } from '@/servicios/sesion';

import { Ingresar } from './Ingresar';

beforeEach(async () => {
  await AsyncStorage.clear();
});

function dibujar(
  alIngresar: (rol: string) => void = () => undefined,
  extras: Partial<Parameters<typeof Ingresar>[0]> = {},
  servicio?: ServicioSesion,
) {
  return renderPantalla(
    <ProveedorSesion servicio={servicio}>
      <Ingresar alIngresar={alIngresar} {...extras} />
    </ProveedorSesion>,
  );
}

describe('Ingresar', () => {
  it('no pregunta con qué rol se entra ni lo nombra', async () => {
    const pantalla = await dibujar();
    expect(pantalla.getByText('Entrá con tu cuenta de Andén.')).toBeTruthy();
    expect(pantalla.queryByText(/chofer/i)).toBeNull();
    expect(pantalla.queryByText(/conductor/i)).toBeNull();
    expect(pantalla.queryByText(/pasajero/i)).toBeNull();
    expect(pantalla.getByLabelText('Usuario, teléfono o código')).toBeTruthy();
    expect(pantalla.getByLabelText('Contraseña')).toBeTruthy();
  });

  it('no deja ingresar sin datos', async () => {
    const pantalla = await dibujar();
    expect(
      pantalla.getByRole('button', { name: 'Ingresar' }).props
        .accessibilityState.disabled,
    ).toBe(true);
  });

  it('con un código de conductor entra y la cuenta dice que es conductor', async () => {
    const alIngresar = jest.fn();
    const pantalla = await dibujar(alIngresar);
    await fireEvent.changeText(
      pantalla.getByLabelText('Usuario, teléfono o código'),
      '1001',
    );
    await fireEvent.changeText(pantalla.getByLabelText('Contraseña'), '2026');
    await fireEvent.press(pantalla.getByRole('button', { name: 'Ingresar' }));
    await waitFor(() => expect(alIngresar).toHaveBeenCalledWith('conductor'));
  });

  it('con un usuario de pasajero entra por la misma pantalla y la cuenta dice que es pasajero', async () => {
    const alIngresar = jest.fn();
    const pantalla = await dibujar(alIngresar);
    await fireEvent.changeText(
      pantalla.getByLabelText('Usuario, teléfono o código'),
      'ana',
    );
    await fireEvent.changeText(pantalla.getByLabelText('Contraseña'), '2026');
    await fireEvent.press(pantalla.getByRole('button', { name: 'Ingresar' }));
    await waitFor(() => expect(alIngresar).toHaveBeenCalledWith('pasajero'));
  });

  it('con datos equivocados avisa sin decir cuál falló', async () => {
    const alIngresar = jest.fn();
    const pantalla = await dibujar(alIngresar);
    await fireEvent.changeText(
      pantalla.getByLabelText('Usuario, teléfono o código'),
      '1001',
    );
    await fireEvent.changeText(pantalla.getByLabelText('Contraseña'), 'mala');
    await fireEvent.press(pantalla.getByRole('button', { name: 'Ingresar' }));
    expect(
      await pantalla.findByText('Los datos no son correctos.'),
    ).toBeTruthy();
    expect(alIngresar).not.toHaveBeenCalled();
  });

  it('oculta la contraseña mientras se escribe', async () => {
    const pantalla = await dibujar();
    expect(pantalla.getByLabelText('Contraseña').props.secureTextEntry).toBe(
      true,
    );
  });

  it('ofrece crear una cuenta cuando se le da cómo', async () => {
    const alCrearCuenta = jest.fn();
    const pantalla = await dibujar(undefined, { alCrearCuenta });
    await fireEvent.press(
      pantalla.getByRole('button', { name: 'Crear cuenta' }),
    );
    expect(alCrearCuenta).toHaveBeenCalledTimes(1);
  });

  it('sin esas opciones no muestra los enlaces', async () => {
    const pantalla = await dibujar();
    expect(pantalla.queryByRole('button', { name: 'Crear cuenta' })).toBeNull();
  });

  it('tocar fuera de los campos cierra el teclado', async () => {
    const cerrar = jest.spyOn(Keyboard, 'dismiss');
    const pantalla = await dibujar();
    await fireEvent.press(pantalla.getByTestId('ingresar-envoltura'));
    expect(cerrar).toHaveBeenCalledTimes(1);
    cerrar.mockRestore();
  });
});

it('pide el código por sms y entra con el rol de la cuenta verificada', async () => {
  const alIngresar = jest.fn();
  const enviar = jest
    .fn<NonNullable<ServicioSesion['sms']>['enviar']>()
    .mockResolvedValue({ ok: true, valor: undefined });
  const verificar = jest
    .fn<NonNullable<ServicioSesion['sms']>['verificar']>()
    .mockResolvedValue({
      ok: true,
      valor: { nombre: 'Luis', rol: 'conductor' },
    });
  const pantalla = await dibujar(
    alIngresar,
    {},
    {
      ...crearSesionLocal([]),
      sms: { enviar, verificar },
    },
  );

  await fireEvent.changeText(
    pantalla.getByLabelText('Número de teléfono'),
    '88881234',
  );
  await fireEvent.press(
    pantalla.getByRole('button', { name: 'Enviar código por SMS' }),
  );
  expect(enviar).toHaveBeenCalledWith('88881234');
  expect(
    await pantalla.findByText('Enviamos un código a 88881234.'),
  ).toBeTruthy();
  expect(alIngresar).not.toHaveBeenCalled();

  const campoCodigo = pantalla.getByLabelText('Código de 6 dígitos');
  const botonVerificar = pantalla.getByRole('button', {
    name: 'Verificar código',
  });
  await fireEvent.changeText(campoCodigo, '012');
  expect(botonVerificar.props.accessibilityState.disabled).toBe(true);
  await fireEvent.changeText(campoCodigo, '012 345');
  await fireEvent.press(
    pantalla.getByRole('button', { name: 'Verificar código' }),
  );
  await waitFor(() => expect(alIngresar).toHaveBeenCalledWith('conductor'));
  expect(verificar).toHaveBeenCalledWith('88881234', '012345');
});

it('reenvía al mismo número y permite corregirlo sin disparar otro sms', async () => {
  const enviar = jest
    .fn<NonNullable<ServicioSesion['sms']>['enviar']>()
    .mockResolvedValue({ ok: true, valor: undefined });
  const verificar = jest.fn<NonNullable<ServicioSesion['sms']>['verificar']>();
  const pantalla = await dibujar(
    undefined,
    {},
    {
      ...crearSesionLocal([]),
      sms: { enviar, verificar },
    },
  );

  await fireEvent.changeText(
    pantalla.getByLabelText('Número de teléfono'),
    '88881234',
  );
  await fireEvent.press(
    pantalla.getByRole('button', { name: 'Enviar código por SMS' }),
  );
  await fireEvent.changeText(
    await pantalla.findByLabelText('Código de 6 dígitos'),
    '012345',
  );
  await fireEvent.press(
    pantalla.getByRole('button', { name: 'Reenviar código' }),
  );
  expect(
    await pantalla.findByText('Enviamos otro código a 88881234.'),
  ).toBeTruthy();
  expect(pantalla.getByLabelText('Código de 6 dígitos').props.value).toBe('');
  expect(enviar).toHaveBeenNthCalledWith(2, '88881234');

  await fireEvent.press(
    pantalla.getByRole('button', { name: 'Cambiar número' }),
  );
  expect(pantalla.getByLabelText('Número de teléfono').props.value).toBe(
    '88881234',
  );
  expect(enviar).toHaveBeenCalledTimes(2);
});
