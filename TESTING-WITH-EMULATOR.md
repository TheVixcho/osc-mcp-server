# Probar el servidor MCP con un emulador X32 en Linux (sin hardware)

Esta guía monta un entorno completo de pruebas en Linux: un **emulador de consola X32**
que responde por OSC, el **servidor MCP** de este repo apuntándolo, y opcionalmente
**X32-Edit** (el editor oficial de Behringer) para ver la mesa gráficamente.

Está escrita para que una persona o una IA la siga de principio a fin y deje todo funcionando.

> **Licencias.** Este repositorio **no** incluye ni el emulador de terceros ni X32-Edit.
> - El emulador es de Patrick-Gilles Maillot (repo `pmaillot/X32-Behringer`), con su propia licencia.
> - X32-Edit es software **propietario de Behringer/Music Tribe** y no se puede redistribuir.
>
> Ambos se descargan/clonan localmente siguiendo los pasos de abajo. Las carpetas
> `emulator-linux-src/` y `X32-Edit/` están en `.gitignore` a propósito.

---

## Requisitos

- Linux x86-64 con `gcc`, `git`, `make` y Node.js 18+ (`node --version`).
- Para la GUI: un entorno gráfico (X11 o Wayland con Xwayland). Comprueba con `echo $DISPLAY`.

---

## 1. Compilar el servidor MCP

```bash
cd osc-mcp-server
npm install
npm run build          # genera dist/
```

---

## 2. Compilar el emulador X32 (headless, solo OSC)

El emulador `X32.c` responde a comandos OSC por UDP en el puerto **10023** como lo haría
una X32 real. No tiene interfaz gráfica: es para pruebas automatizadas.

```bash
# desde la raíz del repo
git clone --depth 1 https://github.com/pmaillot/X32-Behringer.git emulator-linux-src
cd emulator-linux-src
gcc X32.c X32lib/Xsprint.c X32lib/Xdump.c -o X32 -lm
```

### Parche para compiladores modernos (GCC 14+/C23)

Con GCC 14 o superior la compilación falla por prototipos estrictos de C23:

```
error: too many arguments to function 'function_node_single'; expected 0, have 1
```

Arréglalo así en `emulator-linux-src/X32.c`:

1. Cambia la **declaración** (cerca de la línea 308):
   ```c
   int function_node_single();      // ANTES
   int function_node_single(int);   // DESPUÉS
   ```
2. Cambia la **definición** (cerca de la línea 4470):
   ```c
   int function_node_single() {                 // ANTES
   int function_node_single(int unused_index) { // DESPUÉS
   (void)unused_index;
   ```
   El cuerpo usa la variable global `node_single_index`, así que el argumento se ignora
   y el comportamiento no cambia.

Vuelve a compilar y comprueba:

```bash
gcc X32.c X32lib/Xsprint.c X32lib/Xdump.c -o X32 -lm
./X32 -h       # debe imprimir las opciones de uso
```

---

## 3. Elegir la IP de escucha

- **Solo pruebas por consola (MCP + emulador):** usa `127.0.0.1`.
- **Si vas a usar X32-Edit (GUI):** usa la **IP LAN real** de la máquina, porque X32-Edit
  descubre consolas por *broadcast* de red y no ve `127.0.0.1`.

Obtén tu IP LAN:

```bash
ip -4 addr show | grep "inet " | grep -v 127.0.0.1
# ejemplo de salida: inet 192.168.1.198/24 ... eno1
```

En esta guía se usa `192.168.1.198` como ejemplo. **Sustitúyela por la tuya.**

---

## 4. Arrancar el emulador

```bash
cd emulator-linux-src
# GUI: usa tu IP LAN. Solo consola: usa 127.0.0.1
nohup ./X32 -i 192.168.1.198 -v 1 -x 1 > /tmp/x32-emulator.log 2>&1 &
echo $!          # anota el PID
```

Opciones: `-v 1` verbose, `-x 1` muestra el tráfico `/xremote` (suscripción de X32-Edit).

Verifica que escucha:

```bash
ss -lunp | grep 10023
```

---

## 5. Configurar y arrancar el servidor MCP

Crea un `.env` (no se versiona) apuntando al emulador:

```bash
# osc-mcp-server/.env
OSC_HOST=192.168.1.198   # la misma IP del paso 3/4 (o 127.0.0.1 sin GUI)
OSC_PORT=10023
```

El servidor es MCP por **stdio**: normalmente lo lanza un cliente MCP. El servidor
no lee `.env` por sí mismo; pásale las variables por entorno. Para una prueba suelta:

```bash
cd osc-mcp-server
OSC_HOST=192.168.1.198 OSC_PORT=10023 node test-connection.js
```

Debe conectar y leer el estado del emulador (info, status, fader del canal 1).

### Registrar el servidor en un cliente MCP

Entrada tipo (Claude Desktop, Kiro, etc.):

```json
{
  "mcpServers": {
    "osc-mcp": {
      "command": "node",
      "args": ["/ruta/absoluta/a/osc-mcp-server/dist/index.js"],
      "env": {
        "OSC_HOST": "192.168.1.198",
        "OSC_PORT": "10023"
      }
    }
  }
}
```

---

## 6. (Opcional) X32-Edit: ver la mesa gráficamente

X32-Edit es el editor **oficial de Behringer** con la UI idéntica a la consola.
No se incluye aquí; descárgalo tú:

1. Entra a la página del producto X32 en **behringer.com** → sección **Downloads / Software**.
2. Elige **X32-Edit** versión **Linux** (la 4.4.1 corrige un bug de guardar/cargar).
3. Descargas un `.tar.gz`. Extráelo dentro del repo en `X32-Edit/` (carpeta ignorada por git):

```bash
mkdir -p X32-Edit
tar xzf ~/Descargas/X32-Edit_LINUX_*.tar.gz -C X32-Edit
chmod +x X32-Edit/X32-Edit
ldd X32-Edit/X32-Edit | grep "not found"   # vacío = todas las libs resueltas
```

4. Lánzalo (con el emulador ya escuchando en tu IP LAN):

```bash
cd X32-Edit
DISPLAY=:1 ./X32-Edit &      # ajusta DISPLAY a tu sesión
```

5. En la ventana de X32-Edit, ve a **Setup** y selecciona la consola que aparezca con
   tu IP LAN (nombre "X32 Emulator"). Al conectarse descargará todo el estado y verás
   la mesa. En el log del emulador (`/tmp/x32-emulator.log`) verás llegar `/xremote`
   y las peticiones de estado.

Con X32-Edit suscrito, **cualquier cambio que haga el servidor MCP se refleja en vivo**
en la UI, y viceversa.

---

## 7. Scripts de ejemplo incluidos

Estos scripts usan el cliente OSC del repo (`dist/osc-client.js`) para configurar canales.
Ejecútalos con las variables de entorno apuntando al emulador:

```bash
# Canal 1 como voz principal (gate, compresor, EQ, fader, pan)
OSC_HOST=192.168.1.198 OSC_PORT=10023 node setup-vocal-ch1.js

# Banda completa en los canales 1-10:
#   1 LEAD VOX | 2 VOX 2 | 3 VOX 3 | 4 GUITARRA | 5 GUIT ELEC | 6 BAJO
#   7 KICK | 8 FLOOR TOM (bajos) | 9 SNARE | 10 OVERHEAD (altos)
OSC_HOST=192.168.1.198 OSC_PORT=10023 node setup-band.js
```

Los valores de gate/compresor/EQ son puntos de partida por tipo de fuente; en una mezcla
real se afinan al oído. Úsalos como plantilla para otros canales.

---

## 8. Parar todo

```bash
# usa los PID que anotaste, o búscalos:
pkill -f 'X32-Edit'
pkill -f 'node dist/index.js'
pkill -f './X32 -i'
```

---

## Referencia rápida para una IA

1. `npm install && npm run build`
2. Clonar `pmaillot/X32-Behringer` en `emulator-linux-src/`, aplicar el parche de la sección 2, compilar con `gcc X32.c X32lib/Xsprint.c X32lib/Xdump.c -o X32 -lm`.
3. Detectar IP LAN con `ip -4 addr`. Usar `127.0.0.1` si no hace falta GUI.
4. Arrancar `./X32 -i <IP> -v 1 -x 1`, comprobar puerto 10023 con `ss -lunp`.
5. Escribir `.env` con `OSC_HOST=<IP>` y `OSC_PORT=10023`; validar con `node test-connection.js`.
6. GUI opcional: pedir al usuario que descargue X32-Edit (propietario), extraer en `X32-Edit/`, lanzar y seleccionar la consola en Setup.
7. Configurar canales con los scripts `setup-*.js` o con las herramientas MCP del servidor.
