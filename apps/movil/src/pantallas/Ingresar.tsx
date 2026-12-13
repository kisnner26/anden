import { useState } from 'react';
import {
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Autobus } from '@/componentes/Autobus';
import { Bloque } from '@/componentes/Bloque';
import { BotonAccion } from '@/componentes/BotonAccion';
import { CampoTexto } from '@/componentes/CampoTexto';
import { emitirSenal } from '@/datos/senalesDeAyuda';
import { useSesion } from '@/datos/useSesion';
import type { Rol } from '@/servicios/sesion';
import { espacios, tamanosControl } from '@/tema/espacios';
import { tipografia } from '@/tema/tipografia';
import { useTema } from '@/tema/useTema';
import { rellenar } from '@/textos/rellenar';
import { t } from '@/textos/t';

export interface PropiedadesIngresar {
  /** crea una cuenta nueva de pasajero */
  alCrearCuenta?: () => void;
  /** la sesión quedó iniciada; el rol lo decidió la cuenta, no quien entró */
  alIngresar: (rol: Rol) => void;
}

/**
 * el acceso usa sms con supabase y conserva la contraseña para cuentas anteriores.
 * la cuenta determina si la persona es pasajera o conductora.
 */
export function Ingresar({ alCrearCuenta, alIngresar }: PropiedadesIngresar) {
  const { colores } = useTema();
  const margenes = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { iniciar, sms } = useSesion();
  const [usarClave, establecerUsarClave] = useState(false);
  const [telefono, establecerTelefono] = useState('');
  const [codigo, establecerCodigo] = useState('');
  const [reenviado, establecerReenviado] = useState(false);
  const [destinoSms, establecerDestinoSms] = useState<string | null>(null);
  const [errorSms, establecerErrorSms] = useState<
    'telefono' | 'envio' | 'codigo' | null
  >(null);
  const mostrarSms = sms && !usarClave;
  const [identificador, establecerIdentificador] = useState('');
  const [clave, establecerClave] = useState('');
  const [error, establecerError] = useState(false);
  const [ingresando, establecerIngresando] = useState(false);

  async function entrar() {
    establecerIngresando(true);
    establecerError(false);
    const resultado = await iniciar(identificador, clave);
    establecerIngresando(false);
    if (resultado.ok) alIngresar(resultado.valor.rol);
    else {
      establecerError(true);
      emitirSenal('errorIngreso');
    }
  }

  async function continuarSms(accion: 'enviar' | 'verificar') {
    if (!sms || ingresando) return;
    establecerIngresando(true);
    establecerErrorSms(null);
    try {
      if (accion === 'verificar' && destinoSms) {
        const resultado = await sms.verificar(destinoSms, codigo);
        if (resultado.ok) alIngresar(resultado.valor.rol);
        else establecerErrorSms(resultado.error);
      } else {
        const numero = destinoSms ?? telefono;
        const resultado = await sms.enviar(numero);
        if (resultado.ok) {
          establecerReenviado(destinoSms !== null);
          establecerDestinoSms(numero);
          establecerCodigo('');
        } else establecerErrorSms(resultado.error);
      }
    } catch {
      establecerErrorSms(accion === 'enviar' ? 'envio' : 'codigo');
    } finally {
      establecerIngresando(false);
    }
  }

  function reiniciarSms() {
    establecerDestinoSms(null);
    establecerReenviado(false);
    establecerCodigo('');
    establecerErrorSms(null);
  }

  return (
    <ScrollView
      contentContainerStyle={[
        estilos.contenido,
        {
          paddingBottom: espacios.cuarentaYOcho,
          paddingTop: margenes.top + espacios.veinticuatro,
        },
      ]}
      automaticallyAdjustKeyboardInsets
      keyboardDismissMode="interactive"
      keyboardShouldPersistTaps="handled"
      style={{ backgroundColor: colores.fondo }}
    >
      {/* tocar fuera de los campos cierra el teclado, que a veces no tiene tecla para cerrarse */}
      <Pressable
        accessible={false}
        onPress={Keyboard.dismiss}
        style={estilos.envoltura}
        testID="ingresar-envoltura"
      >
        <Autobus ancho={Math.round(width * 0.45)} />
        <Text
          accessibilityRole="header"
          style={[tipografia.titularPantalla, { color: colores.tinta }]}
        >
          {t('ingresar.titulo')}.
        </Text>
        <Text style={[tipografia.cuerpo, { color: colores.tintaSuave }]}>
          {t('ingresar.detalle')}
        </Text>

        {mostrarSms ? (
          <Bloque estiloContenido={estilos.formulario}>
            {destinoSms ? (
              <>
                <Text
                  accessibilityLiveRegion="polite"
                  style={[tipografia.cuerpo, { color: colores.tintaSuave }]}
                >
                  {rellenar(
                    t(
                      reenviado
                        ? 'ingresar.sms.reenviado'
                        : 'ingresar.sms.enviado',
                    ),
                    {
                      telefono: destinoSms,
                    },
                  )}
                </Text>
                <CampoTexto
                  alCambiar={(valor) => {
                    establecerCodigo(valor.replace(/\D/g, '').slice(0, 6));
                    establecerErrorSms(null);
                  }}
                  autocompletar={Platform.select({
                    android: 'sms-otp',
                    ios: 'one-time-code',
                  })}
                  error={
                    errorSms === 'codigo'
                      ? t('ingresar.sms.errorCodigo')
                      : undefined
                  }
                  etiqueta={t('ingresar.sms.codigo')}
                  teclado="number-pad"
                  valor={codigo}
                />
                {errorSms === 'envio' && (
                  <Text
                    accessibilityLiveRegion="polite"
                    style={[tipografia.pequeno, { color: colores.cancelado }]}
                  >
                    {t('ingresar.sms.errorReenvio')}
                  </Text>
                )}
              </>
            ) : (
              <CampoTexto
                alCambiar={(valor) => {
                  establecerTelefono(valor);
                  establecerErrorSms(null);
                }}
                error={
                  errorSms === 'telefono'
                    ? t('ingresar.sms.errorTelefono')
                    : errorSms === 'envio'
                      ? t('ingresar.sms.errorEnvio')
                      : undefined
                }
                autocompletar="tel"
                etiqueta={t('ingresar.sms.telefono')}
                teclado="phone-pad"
                valor={telefono}
              />
            )}
            <BotonAccion
              alPresionar={() =>
                void continuarSms(destinoSms ? 'verificar' : 'enviar')
              }
              cargando={ingresando}
              deshabilitado={
                destinoSms ? codigo.length !== 6 : telefono.trim() === ''
              }
              etiqueta={t(
                destinoSms ? 'ingresar.sms.verificar' : 'ingresar.sms.enviar',
              )}
            />
            {destinoSms && (
              <>
                <Pressable
                  accessibilityRole="button"
                  disabled={ingresando}
                  onPress={() => void continuarSms('enviar')}
                  style={estilos.enlace}
                >
                  <Text
                    style={[
                      tipografia.subtitulo,
                      { color: colores.ambarTexto },
                    ]}
                  >
                    {t('ingresar.sms.reenviar')}
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  disabled={ingresando}
                  onPress={reiniciarSms}
                  style={estilos.enlace}
                >
                  <Text
                    style={[
                      tipografia.subtitulo,
                      { color: colores.ambarTexto },
                    ]}
                  >
                    {t('ingresar.sms.cambiarNumero')}
                  </Text>
                </Pressable>
              </>
            )}
          </Bloque>
        ) : (
          <Bloque estiloContenido={estilos.formulario}>
            <CampoTexto
              alCambiar={(valor) => {
                establecerIdentificador(valor);
                establecerError(false);
              }}
              etiqueta={t('ingresar.identificador')}
              valor={identificador}
            />
            <CampoTexto
              alCambiar={(valor) => {
                establecerClave(valor);
                establecerError(false);
              }}
              error={error ? t('ingresar.error') : undefined}
              etiqueta={t('ingresar.clave')}
              oculto
              valor={clave}
            />
            <BotonAccion
              alPresionar={() => void entrar()}
              cargando={ingresando}
              deshabilitado={identificador.trim() === '' || clave === ''}
              etiqueta={t('ingresar.entrar')}
            />
          </Bloque>
        )}
        {sms && (
          <Pressable
            accessibilityRole="button"
            disabled={ingresando}
            onPress={() => {
              reiniciarSms();
              establecerUsarClave(!usarClave);
            }}
            style={estilos.enlace}
          >
            <Text style={[tipografia.subtitulo, { color: colores.ambarTexto }]}>
              {t(usarClave ? 'ingresar.sms.usarSms' : 'ingresar.sms.usarClave')}
            </Text>
          </Pressable>
        )}

        {alCrearCuenta && (
          <Pressable
            accessibilityRole="button"
            onPress={alCrearCuenta}
            style={estilos.enlace}
          >
            <Text style={[tipografia.subtitulo, { color: colores.ambarTexto }]}>
              {t('ingresar.crear')}
            </Text>
          </Pressable>
        )}
      </Pressable>
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  contenido: { flexGrow: 1, paddingHorizontal: espacios.lateral },
  enlace: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: tamanosControl.toqueMinimo,
  },
  // sin el recuadro de prueba el contenido se reparte y se centra según el alto de la pantalla
  envoltura: {
    flexGrow: 1,
    gap: espacios.veinticuatro,
    justifyContent: 'center',
  },
  formulario: { gap: espacios.dieciseis, padding: espacios.veinticuatro },
});
