#!/usr/bin/env node
// Configura el canal 1 como vocal de cantante usando el cliente OSC del proyecto.
import { OSCClient } from "./dist/osc-client.js";

const OSC_HOST = process.env.OSC_HOST || "192.168.1.198";
const OSC_PORT = parseInt(process.env.OSC_PORT || "10023");

const osc = new OSCClient(OSC_HOST, OSC_PORT);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
    console.log(`Conectando a ${OSC_HOST}:${OSC_PORT}...`);
    await osc.connect();
    console.log("Conectado. Configurando canal 1 como vocal de cantante.\n");

    const CH = 1;

    // --- Identidad del canal ---
    await osc.setChannelName(CH, "LEAD VOX"); await sleep(40);
    await osc.setChannelColor(CH, 5); // 5 = cian en X32 (buena visibilidad)
    await sleep(40);
    console.log("Nombre: LEAD VOX | Color: cian");

    // --- Gate: elimina ruido/respiración entre frases ---
    await osc.setGate(CH, -40);        // umbral -40 dB
    await sleep(30);
    await osc.setGateRange(CH, 0.5);   // atenuacion moderada
    await sleep(30);
    await osc.setGateAttack(CH, 0.1);  // ataque rapido
    await sleep(30);
    await osc.setGateRelease(CH, 0.4); // release medio
    await sleep(30);
    await osc.setGateOn(CH, true);     // gate activo
    await sleep(40);
    console.log("Gate: umbral -40 dB, activo");

    // --- Compresor: controla dinamica de la voz ---
    await osc.setCompressor(CH, -18, 3);     // umbral -18 dB, ratio 3:1
    await sleep(40);
    await osc.setCompressorAttack(CH, 0.2);  // ataque suave
    await sleep(30);
    await osc.setCompressorRelease(CH, 0.5); // release medio
    await sleep(30);
    await osc.setCompressorGain(CH, 0.3);    // make-up gain
    await sleep(30);
    await osc.setCompressorOn(CH, true);     // comp activo
    await sleep(40);
    console.log("Compresor: -18 dB, 3:1, activo");

    // --- EQ: tipico de voz (corte de graves + presencia) ---
    await osc.setEQOn(CH, true); await sleep(30);
    // Banda 1: corte de graves (low cut / shelf bajo)
    await osc.setEQ(CH, 1, -6); await sleep(30);        // -6 dB en graves
    // Banda 3: aire/presencia (realce en agudos)
    await osc.setEQ(CH, 3, 3); await sleep(30);         // +3 dB presencia
    console.log("EQ: graves -6 dB, presencia +3 dB, activo");

    // --- Nivel y paneo ---
    await osc.setPan(CH, 0.5);    // centrado
    await sleep(30);
    await osc.setFader(CH, 0.75); // fader a nivel de trabajo (~0 dB aprox)
    await sleep(30);
    await osc.muteChannel(CH, false); // sin mute
    await sleep(40);
    console.log("Fader: 75% | Pan: centro | Unmute\n");

    // --- Verificacion leyendo de vuelta ---
    const name = await osc.getChannelName(CH);
    const fader = await osc.getFader(CH);
    const pan = await osc.getPan(CH);
    console.log("--- Verificacion (leido del emulador) ---");
    console.log(`Nombre: ${name}`);
    console.log(`Fader:  ${(fader * 100).toFixed(1)}%`);
    console.log(`Pan:    ${(pan * 100).toFixed(1)}%`);

    osc.close();
    console.log("\nListo. Revisa el canal 1 en X32-Edit.");
    process.exit(0);
}

main().catch((e) => { console.error("Error:", e.message); process.exit(1); });
