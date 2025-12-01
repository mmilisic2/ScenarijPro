let editor;

window.onload = function() {
    let editorDiv = document.getElementById("editor");
    editor = new EditorTeksta(editorDiv);
};

function prikaziDetaljno(naslov, podaci) {
    document.getElementById("poruke").innerHTML = `
        <pre style="
            padding: 10px;
            font-size: 15px;
            white-space: pre-wrap;
        ">${JSON.stringify(podaci, null, 4)}</pre>
    `;
}


function prikazi(tekst) {
    document.getElementById("poruke").innerHTML = `
        <div style="
            padding: 15px; 
            background: #fff;
            border: 1px solid #ddd; 
            border-radius: 10px;
            font-size: 16px;
        ">
            ${tekst}
        </div>
    `;
}


function klikDugme(referenca) {
    const vrijednost = referenca.value;
    const et = editor; // tvoj editor
    const poruke = document.getElementById("poruke");

    if (vrijednost === "Bold") { et.formatirajTekst("bold"); return false; }
    if (vrijednost === "Italic") { et.formatirajTekst("italic"); return false; }
    if (vrijednost === "Underline") { et.formatirajTekst("underline"); return false; }
    
    if (vrijednost === "BrojRijeci") {
    const r = et.dajBrojRijeci();
    prikazi(`Ukupno riječi: ${r.ukupno} | Bold: ${r.boldiranih} | Italic: ${r.italic}`);
    return false;
}
    if (vrijednost === "Uloge") {
        const u = et.dajUloge();
        prikazi("Uloge: " + (u.length ? u.join(", ") : "Nema uloga."));
        return false;
    }
    if (vrijednost === "PogresneUloge") {
        const p = et.pogresnaUloga();
        prikazi("Moguće pogrešne uloge: " + (p.length ? p.join(", ") : "Nema pogrešnih uloga."));
        return false;
    }
    if (vrijednost === "BrojLinija") {
    const u = prompt("Unesi ime uloge:");
    if (!u) return false;
    const ulogaVelika = u.toUpperCase();
    console.log("Tražim ulogu:", ulogaVelika);
    const n = et.brojLinijaTeksta(ulogaVelika);
    console.log("Rezultat:", n);
    prikazi(`Uloga ${ulogaVelika} ima ${n} linija teksta.`);
    return false;
}
    if (vrijednost === "ScenarijUloge") {
        const u = prompt("Unesi ime uloge:");
        if (!u) return false;
        const s = et.scenarijUloge(u);
        if (!s.length) { prikazi("Uloga nije pronađena."); return false; }
        prikaziDetaljno(`Scenarij uloge: ${u} (${s.length} pojavljivanja)`, s);
        return false;
    }
    if (vrijednost === "GrupisiUloge") {
        const g = et.grupisiUloge();
        prikaziDetaljno("Grupisane uloge", g);
        return false;
    }
    return false;
}