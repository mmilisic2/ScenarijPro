let editor;
let currentScenarioId = null;

window.onload = function() {
    let editorDiv = document.getElementById("editor");
    editor = new EditorTeksta(editorDiv);
    
    document.querySelector(".save-btn").addEventListener("click", saveScenario);
};

function createScenario() {
    const title = document.getElementById("scenarioTitle").value || "Neimenovani scenarij";
    
    PoziviAjax.postScenario(title, function(status, data){
        if (status === 200 && data) {
            currentScenarioId = data.id;
            document.getElementById("scenarioId").value = data.id;
            
            document.getElementById("editor").innerHTML = '<p>Počni pisati...</p>';
            document.getElementById("editor").focus();
            
            prikazi(`✅ Scenarij kreiran! ID: ${data.id}. Sada možeš pisati u editoru.`);
        } else {
            prikazi(`❌ Greška pri kreiranju scenarija (Status: ${status})`);
        }
    });
}

function getScenario() {
    const scenarioId = document.getElementById("scenarioId").value;
    
    if (!scenarioId) {
        prikazi("❌ Unesi Scenario ID!");
        return;
    }
    
    currentScenarioId = scenarioId;
    
    PoziviAjax.getScenario(scenarioId, function(status, data){
        if (status === 200 && data) {
            const sortedLines = sortLinesByNextId(data.content);
            
            let htmlContent = '';
            sortedLines.forEach(function(line) {
                if (line.text && line.text.trim()) {
                    htmlContent += '<p>' + escapeHtml(line.text) + '</p>';
                } else {
                    htmlContent += '<p><br></p>';
                }
            });
            
            if (!htmlContent) {
                htmlContent = '<p>Počni pisati...</p>';
            }
            
            document.getElementById("editor").innerHTML = htmlContent;
            
            prikazi(`✅ Scenarij učitan! Ukupno linija: ${data.content.length}.`);
        } else if (status === 404) {
            prikazi("❌ Scenarij ne postoji!");
        } else {
            prikazi("❌ Greška pri učitavanju scenarija");
        }
    });
}

function sortLinesByNextId(lines) {
    if (!lines || lines.length === 0) return [];
    
    const allNextIds = lines.map(l => l.nextLineId).filter(id => id !== null);
    const firstLine = lines.find(l => !allNextIds.includes(l.lineId));
    
    if (!firstLine) return lines;
    
    const lineMap = {};
    lines.forEach(line => {
        lineMap[line.lineId] = line;
    });
    
    const sorted = [];
    let currentLine = firstLine;
    const visited = new Set();
    
    while (currentLine && !visited.has(currentLine.lineId)) {
        sorted.push(currentLine);
        visited.add(currentLine.lineId);
        
        if (currentLine.nextLineId === null) break;
        currentLine = lineMap[currentLine.nextLineId];
    }
    
    return sorted;
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function saveScenario() {
    const scenarioId = document.getElementById("scenarioId").value || currentScenarioId;
    const userId = document.getElementById("userId").value || "user1";
    
    if (!scenarioId) {
        prikazi("❌ Prvo kreiraj ili učitaj scenarij!");
        return;
    }
    
    const editorDiv = document.getElementById("editor");
    const fullText = editorDiv.innerText || editorDiv.textContent || '';
    
    if (!fullText.trim()) {
        prikazi("❌ Editor je prazan!");
        return;
    }
    
    const lines = fullText.split('\n').filter(line => line.trim() !== '');
    
    prikazi(`💾 Spremam ${lines.length} linija...`);
    
    PoziviAjax.getScenario(scenarioId, function(status, data){
        if (status === 200 && data) {
            const existingLines = data.content || [];
            saveLines(scenarioId, userId, lines, existingLines);
        } else {
            prikazi("❌ Greška pri dohvatanju scenarija");
        }
    });
}

function saveLines(scenarioId, userId, newLines, existingLines) {
    let savedCount = 0;
    let totalLines = newLines.length;
    
    newLines.forEach((lineText, index) => {
        let lineId;
        
        if (index < existingLines.length) {
            lineId = existingLines[index].lineId;
        } else {
            const maxId = existingLines.length > 0 
                ? Math.max(...existingLines.map(l => l.lineId))
                : 0;
            lineId = maxId + index - existingLines.length + 1;
        }
        
        PoziviAjax.lockLine(scenarioId, lineId, userId, function(lockStatus, lockData){
            if (lockStatus === 200 || lockStatus === 404) {
                PoziviAjax.updateLine(scenarioId, lineId, userId, [lineText], function(updateStatus, updateData){
                    savedCount++;
                    
                    if (updateStatus === 200) {
                        console.log(`✅ Linija ${lineId} spremljena`);
                    } else {
                        console.log(`⚠️ Problem sa linijom ${lineId}`);
                    }
                    
                    if (savedCount === totalLines) {
                        prikazi(`✅ Scenarij uspješno spremljen! (${totalLines} linija)`);
                        setTimeout(function() {
                            getScenario();
                        }, 300);
                    }
                });
            }
        });
    });
}


function lockLine() {
    const scenarioId = document.getElementById("scenarioId").value;
    const lineId = document.getElementById("lineId").value;
    const userId = document.getElementById("userId").value;
    
    if (!scenarioId || !lineId || !userId) {
        prikazi("❌ Unesi Scenario ID, Line ID i User ID!");
        return;
    }
    
    PoziviAjax.getScenario(scenarioId, function(status, data){
        if (status === 200) {
            const line = data.content.find(l => l.lineId == lineId);
            
            if (line) {
                PoziviAjax.lockLine(scenarioId, lineId, userId, function(lockStatus, lockData){
                    if (lockStatus === 200) {
                        document.getElementById("newText").value = line.text;
                        prikazi(`✅ Linija ${lineId} zaključana! Tekst učitan u "Novi tekst linije" polje.`);
                    } else if (lockStatus === 409) {
                        prikazi("❌ Linija je već zaključana");
                    }
                });
            } else {
                prikazi("❌ Linija ne postoji u scenariju");
            }
        }
    });
}

function updateLine() {
    const scenarioId = document.getElementById("scenarioId").value;
    const lineId = document.getElementById("lineId").value;
    const userId = document.getElementById("userId").value;
    const newText = document.getElementById("newText").value;
    
    if (!scenarioId || !lineId || !userId) {
        prikazi("❌ Unesi sve podatke!");
        return;
    }
    
    if (!newText || newText.trim() === '') {
        prikazi("❌ Tekst ne smije biti prazan!");
        return;
    }
    
    PoziviAjax.updateLine(scenarioId, lineId, userId, [newText], function(status, data){
        if (status === 200) {
            prikazi("✅ Linija uspješno ažurirana!");
            
            setTimeout(function() {
                getScenario();
            }, 200);
            
            document.getElementById("newText").value = '';
            document.getElementById("lineId").value = '';
            
        } else if (status === 409) {
            prikazi("❌ Linija nije zaključana ili je zaključana od drugog korisnika");
        } else if (status === 404) {
            prikazi("❌ Linija ili scenarij ne postoji");
        } else if (status === 400) {
            prikazi("❌ Niz teksta ne smije biti prazan");
        } else {
            prikazi("❌ Greška pri ažuriranju linije (status: " + status + ")");
        }
    });
}

function lockCharacter() {
    const scenarioId = document.getElementById("scenarioId").value;
    const characterName = document.getElementById("characterName").value;
    const userId = document.getElementById("userId").value;
    
    if (!scenarioId || !characterName || !userId) {
        prikazi("❌ Unesi sve podatke!");
        return;
    }
    
    PoziviAjax.lockCharacter(scenarioId, characterName, userId, function(status, data){
        if (status === 200 && data) {
            prikazi("✅ " + data.message);
        } else if (status === 409) {
            prikazi("❌ Ime lika je već zaključano");
        } else if (status === 404) {
            prikazi("❌ Scenarij ne postoji");
        }
    });
}

function updateCharacter() {
    const scenarioId = document.getElementById("scenarioId").value;
    const userId = document.getElementById("userId").value;
    const oldName = document.getElementById("oldName").value;
    const newName = document.getElementById("newName").value;
    
    if (!scenarioId || !userId || !oldName || !newName) {
        prikazi("❌ Unesi sve podatke!");
        return;
    }
    
    PoziviAjax.updateCharacter(scenarioId, userId, oldName, newName, function(status, data){
        if (status === 200 && data) {
            prikazi("✅ " + data.message);
            setTimeout(function() {
                getScenario();
            }, 200);
        } else if (status === 404) {
            prikazi("❌ Scenarij ne postoji");
        }
    });
}

function getDeltas() {
    const scenarioId = document.getElementById("scenarioId").value;
    const since = document.getElementById("since").value || 0;
    
    if (!scenarioId) {
        prikazi("❌ Unesi Scenario ID!");
        return;
    }
    
    PoziviAjax.getDeltas(scenarioId, since, function(status, data){
        if (status === 200 && data) {
            prikaziDetaljno("Delta promjene", data.deltas);
        } else if (status === 404) {
            prikazi("❌ Scenarij ne postoji");
        }
    });
}

function prikaziDetaljno(naslov, podaci) {
    document.getElementById("poruke").innerHTML = `
        <strong>${naslov}:</strong>
        <pre style="padding: 10px; font-size: 13px; background: #f5f5f5; border-radius: 5px; margin-top: 10px; max-height: 400px; overflow-y: auto;">${JSON.stringify(podaci, null, 2)}</pre>
    `;
}

function prikazi(tekst) {
    document.getElementById("poruke").innerHTML = `
        <div style="padding: 15px; background: #fff; border: 1px solid #ddd; border-radius: 10px; font-size: 14px; line-height: 1.6; margin: 10px 0;">
            ${tekst}
        </div>
    `;
}

function klikDugme(referenca) {
    const vrijednost = referenca.value;
    const et = editor;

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
        const n = et.brojLinijaTeksta(u.toUpperCase());
        prikazi(`Uloga ${u.toUpperCase()} ima ${n} linija teksta.`);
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