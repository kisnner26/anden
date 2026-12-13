import { LinearGradient } from 'expo-linear-gradient';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Icono, type NombreIcono } from '@/componentes/Icono';
import { useResorte } from '@/componentes/Presionable';
import { useSensaciones } from '@/datos/useSensaciones';
import { espacios, radios } from '@/tema/espacios';
import { tipografia } from '@/tema/tipografia';
import { useTema } from '@/tema/useTema';

export interface PropiedadesBotonAccion {
  alPresionar: () => void;
  /** mientras trabaja muestra una rueda en el círculo y no deja volver a tocarlo */
  cargando?: boolean;
  deshabilitado?: boolean;
  etiqueta: string;
  /** ícono dentro del círculo negro de la derecha */
  icono?: NombreIcono;
}

/** el botón ámbar de la pantalla: píldora con degradado y un círculo negro a la derecha; solo hay uno por pantalla */
export function BotonAccion({
  alPresionar,
  cargando = false,
  deshabilitado = false,
  etiqueta,
  icono = 'siguiente',
}: PropiedadesBotonAccion) {
  const { colores } = useTema();
  const resorte = useResorte(0.96);
  const sentir = useSensaciones();

  function presionar() {
    sentir('empuje');
    alPresionar();
  }

  return (
    <Animated.View style={resorte.estilo}>
      <Pressable
        accessibilityLabel={etiqueta}
        accessibilityRole="button"
        accessibilityState={{
          busy: cargando,
          disabled: deshabilitado || cargando,
        }}
        disabled={deshabilitado || cargando}
        onPress={presionar}
        onPressIn={resorte.alApretar}
        onPressOut={resorte.alSoltar}
        style={({ pressed }) => [
          estilos.contenedor,
          { opacity: deshabilitado ? 0.5 : pressed ? 0.92 : 1 },
        ]}
      >
        <LinearGradient
          colors={[colores.ambar, colores.ambarProfundo]}
          end={{ x: 1, y: 1 }}
          start={{ x: 0, y: 0 }}
          style={estilos.degradado}
        >
          <Text
            style={[
              tipografia.subtitulo,
              estilos.etiqueta,
              { color: colores.sobreAmbar },
            ]}
          >
            {etiqueta}
          </Text>
          <LinearGradient
            colors={[colores.bloqueNegroClaro, colores.bloqueNegro]}
            end={{ x: 1, y: 1 }}
            start={{ x: 0, y: 0 }}
            style={estilos.circulo}
          >
            <View>
              {cargando ? (
                <ActivityIndicator color={colores.ambar} />
              ) : (
                <Icono
                  color={colores.sobreNegro}
                  nombre={icono}
                  tamano="grande"
                />
              )}
            </View>
          </LinearGradient>
        </LinearGradient>
      </Pressable>
    </Animated.View>
  );
}

const estilos = StyleSheet.create({
  etiqueta: { flexShrink: 1, paddingVertical: espacios.ocho },
  circulo: {
    alignItems: 'center',
    borderRadius: radios.pildora,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  contenedor: { borderRadius: radios.pildora, overflow: 'hidden' },
  degradado: {
    alignItems: 'center',
    borderRadius: radios.pildora,
    flexDirection: 'row',
    gap: espacios.dieciseis,
    minHeight: 54,
    justifyContent: 'space-between',
    minWidth: 156,
    paddingLeft: espacios.veinticuatro,
    paddingRight: 7,
  },
});
