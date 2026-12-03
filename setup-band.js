#!/usr/bin/env node
// Configura una banda completa en el emulador X32 usando el cliente OSC del proyecto.
// Mapa de canales:
//  1 LEAD VOX (ya existe, se re-aplica)   2 VOX 2        3 VOX 3
//  4 GUITARRA (acustica)                  5 GUIT ELEC    6 BAJO
//  7 KICK (bateria bajo)  8 FLOOR TOM (bajo)   9 SNARE (alto)  10 OVERHEAD (alto)
import { OSCClient } from "./dist/osc-client.js";

const OSC_HOST = process.env.OSC_HOST || "192.168.1.198";
const OSC_PORT = parseInt(process.env.OSC_PORT || "10023");
const osc = new OSCClient(OSC_HOST, OSC_PORT);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Colores X32: 1 rojo, 2 verde, 3 amarillo, 4 azul, 5 cian, 6 magenta, 7 blanco
async function base(ch, name, color, faderLvl, pan) {
    await osc.setChannelName(ch, name); await sleep(35);
    await osc.setChannelColor(ch, color); await sleep(35);
    await osc.setPan(ch, pan); await sleep(35);
    await osc.setFader(ch, faderLvl); await sleep(35);
    await osc.muteChannel(ch, false); await sleep(35);
}

async function gate(ch, thrDb, range, atk, rel) {
    await osc.setGate(ch, thrDb); await sleep(30);
    await osc.setGateRange(ch, range); await sleep(30);
    await osc.setGateAttack(ch, atk); await sleep(30);
    await osc.setGateRelease(ch, rel); await sleep(30);
    await osc.setGateOn(ch, true); await sleep(35);
}

async function comp(ch, thrDb, ratio, atk, rel, makeup) {
    await osc.setCompressor(ch, thrDb, ratio); await sleep(35);
    await osc.setCompressorAttack(ch, atk); await sleep(30);
    await osc.setCompressorRelease(ch, rel); await sleep(30);
    await osc.setCompressorGain(ch, makeup); await sleep(30);
    await osc.setCompressorOn(ch, true); await sleep(35);
}

// EQ por bandas en dB: {1:lowGain, 2:lowMidGain, 3:highGain, 4:highGain}
async function eq(ch, bands) {
    await osc.setEQOn(ch, true); await sleep(30);
    for (const [band, g] of Object.entries(bands)) {
        await osc.setEQ(ch, parseInt(band), g); await sleep(30);
    }
}

async function main() {
    console.log(`Conectando a ${OSC_HOST}:${OSC_PORT}...`);
    await osc.connect();
    console.log("Conectado. Configurando banda completa.\n");

    // ---- VOCES (3) ----
    // Ch 1 LEAD VOX - voz principal al centro
    await base(1, "LEAD VOX", 5, 0.75, 0.5);
    await gate(1, -40, 0.5, 0.1, 0.4);
    await comp(1, -18, 3, 0.2, 0.5, 0.3);
    await eq(1, { 1: -6, 3: 3 });
    console.log("Ch1  LEAD VOX   -> voz principal");

    // Ch 2 VOX 2 - coro, ligeramente a la izquierda
    await base(2, "VOX 2", 5, 0.68, 0.38);
    await gate(2, -38, 0.5, 0.1, 0.4);
    await comp(2, -16, 3, 0.2, 0.5, 0.25);
    await eq(2, { 1: -6, 3: 2 });
    console.log("Ch2  VOX 2      -> coro izq");

    // Ch 3 VOX 3 - coro, ligeramente a la derecha
    await base(3, "VOX 3", 5, 0.68, 0.62);
    await gate(3, -38, 0.5, 0.1, 0.4);
    await comp(3, -16, 3, 0.2, 0.5, 0.25);
    await eq(3, { 1: -6, 3: 2 });
    console.log("Ch3  VOX 3      -> coro der");

    // ---- GUITARRAS ----
    // Ch 4 GUITARRA acustica - brillo, cuerpo controlado, izq
    await base(4, "GUITARRA", 3, 0.65, 0.35);
    await comp(4, -20, 2.5, 0.3, 0.4, 0.2);
    await eq(4, { 1: -4, 3: 3 });
    console.log("Ch4  GUITARRA   -> acustica izq");

    // Ch 5 GUIT ELEC - cuerpo medio, der
    await base(5, "GUIT ELEC", 3, 0.67, 0.65);
    await comp(5, -18, 3, 0.25, 0.4, 0.25);
    await eq(5, { 2: 2, 3: 2 });
    console.log("Ch5  GUIT ELEC  -> electrica der");

    // ---- BAJO ----
    // Ch 6 BAJO - centro, graves solidos, compresion firme
    await base(6, "BAJO", 2, 0.7, 0.5);
    await comp(6, -22, 4, 0.15, 0.3, 0.3);
    await eq(6, { 1: 3, 2: -2 });
    console.log("Ch6  BAJO       -> centro");

    // ---- BATERIA: 2 bajos + 2 altos ----
    // Ch 7 KICK (bajo) - centro, pegada
    await base(7, "KICK", 1, 0.72, 0.5);
    await gate(7, -30, 0.7, 0.05, 0.2);
    await comp(7, -16, 4, 0.1, 0.25, 0.3);
    await eq(7, { 1: 4, 2: -3, 3: 2 });
    console.log("Ch7  KICK       -> bateria bajo (bombo)");

    // Ch 8 FLOOR TOM (bajo) - leve izq
    await base(8, "FLOOR TOM", 1, 0.66, 0.42);
    await gate(8, -32, 0.6, 0.05, 0.3);
    await comp(8, -18, 3, 0.1, 0.3, 0.25);
    await eq(8, { 1: 3, 3: 1 });
    console.log("Ch8  FLOOR TOM  -> bateria bajo (tom piso)");

    // Ch 9 SNARE (alto) - centro, cuerpo + ataque
    await base(9, "SNARE", 7, 0.69, 0.5);
    await gate(9, -34, 0.6, 0.05, 0.25);
    await comp(9, -18, 3.5, 0.1, 0.25, 0.3);
    await eq(9, { 2: 2, 3: 3 });
    console.log("Ch9  SNARE      -> bateria alto (caja)");

    // Ch 10 OVERHEAD (alto) - brillo, der
    await base(10, "OVERHEAD", 7, 0.6, 0.6);
    await comp(10, -24, 2, 0.3, 0.4, 0.15);
    await eq(10, { 1: -5, 3: 4 });
    console.log("Ch10 OVERHEAD   -> bateria alto (platillos)");

    // ---- Verificacion de nombres ----
    console.log("\n--- Verificacion (nombres leidos del emulador) ---");
    for (let ch = 1; ch <= 10; ch++) {
        const n = await osc.getChannelName(ch); await sleep(25);
        console.log(`Ch${String(ch).padStart(2)}: ${n}`);
    }

    osc.close();
    console.log("\nListo. Revisa los canales 1-10 en X32-Edit.");
    process.exit(0);
}

main().catch((e) => { console.error("Error:", e.message); process.exit(1); });
