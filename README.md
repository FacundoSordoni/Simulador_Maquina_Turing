# Simulador de máquinas de Turing (notación de la cátedra)

Editor gráfico para armar, combinar y probar máquinas de Turing usando la notación que se enseña en la materia de **Lenguajes Formales**: máquinas básicas (`D`, `I`, `M^z`, `N`, `D^z`, `I^z`) unidas por flechas en un grafo.

## Para qué lo hice

Estudiando para el final me di cuenta de que los ejercicios de máquinas de Turing se resuelven armando máquinas auxiliares y combinándolas, pero no había forma de **comprobar** si lo que dibujaba en papel funcionaba. Los simuladores que existen (JFLAP, automatonsimulator.com) usan estados y transiciones, no la notación de la cátedra. Este simulador permite escribir las máquinas tal como se arman en la materia y ver, paso a paso, qué hace la cinta con cada palabra.

## Qué hace

- Arma máquinas como grafos: cajas (máquinas) unidas por flechas (símbolos que lee el cabezal).
- Cada caja puede tener varias acciones seguidas, por ejemplo `D^a M^a I^_`.
- Se pueden definir máquinas propias y usarlas como cajas dentro de otras.
- Prueba muchas palabras a la vez y muestra si cada una se acepta o se rechaza.
- Muestra la cinta paso a paso, con reproducción automática.
- Las flechas se curvan solas para no tapar otras cajas, y se pueden ajustar a mano.
- Guarda lo que armás en el navegador.

## Notación

| Máquina | Qué hace |
|---|---|
| `D` / `I` | Se mueve una posición a la derecha / izquierda |
| `N` | No hace nada |
| `M^z` | Escribe el símbolo `z` en la posición actual |
| `D^z` / `I^z` | Se mueve a la derecha / izquierda hasta encontrar `z` |

El blanco (□) se escribe `_`. Las flechas pueden leer un símbolo (`a`), varios (`a,b`), negarlos (`¬a`) o cualquiera (sin etiqueta). Si ninguna flecha coincide con lo que lee el cabezal, la máquina se detiene.

## Cómo decide acepta / rechaza

Hay dos convenciones, que se eligen en la página:

1. **Símbolo final:** acepta si termina sobre `#`, rechaza si termina sobre `*`.
2. **Posición final del cabezal:** acepta si termina en el blanco izquierdo donde empezó, rechaza si termina sobre el primer símbolo de la palabra.

## Cómo se usa

1. Agregá cajas desde la paleta, o con la tecla `N`.
2. Con la herramienta **Flecha**, arrastrá de una caja a otra. Al seleccionar la flecha, elegí qué símbolos lee.
3. Escribí las palabras de prueba (una por línea; `ε` es la palabra vacía) y tocá **Probar**.
4. Tocá una palabra de la tabla para ver su cinta paso a paso.

Atajos: `N` o `Alt+N` nueva caja · doble clic (o `Enter`) edita una caja · `Supr` borra lo seleccionado.

## Cómo correrlo

No necesita instalación ni servidor. Abrí `index.html` en el navegador, o usá la versión publicada con GitHub Pages.

```
index.html   estructura de la página
style.css    estilos
app.js       lógica: editor de grafos y simulador
```

## Límites conocidos

- Corta a los **5000 pasos** para no colgarse con bucles infinitos, e indica en qué caja se quedó.
- Trabaja con una sola cinta.
- Lo que armás se guarda solo en tu navegador, no se comparte entre personas.

## Créditos

Hecho por Facundo Sordoni, estudiante de LCC en la FCEIA. El código se desarrolló con ayuda de Claude (Anthropic) a partir de mis requisitos, mis ejemplos de la cátedra y mis pruebas.


