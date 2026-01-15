const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(express.json());

app.use(express.static(path.join(__dirname, 'public')));
app.use('/js', express.static(path.join(__dirname, 'js'))); // DODAJ OVO

let locks = [];
let charLocks = [];

const DATA_DIR = path.join(__dirname, 'data');
const SCENARIOS_DIR = path.join(DATA_DIR, 'scenarios');
const DELTAS_FILE = path.join(DATA_DIR, 'deltas.json');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(SCENARIOS_DIR)) fs.mkdirSync(SCENARIOS_DIR, { recursive: true });


if (!fs.existsSync(DELTAS_FILE)) {
    fs.writeFileSync(DELTAS_FILE, JSON.stringify([], null, 2));
}

function readDeltas() {
    if (!fs.existsSync(DELTAS_FILE)) {
        return [];
    }
    const data = fs.readFileSync(DELTAS_FILE, 'utf8');
    return JSON.parse(data);
}

function writeDeltas(data) {
    fs.writeFileSync(DELTAS_FILE, JSON.stringify(data, null, 2));
}

function readScenario(scenarioId) {
    const scenarioPath = path.join(SCENARIOS_DIR, `scenario-${scenarioId}.json`);
    if (!fs.existsSync(scenarioPath)) {
        return null;
    }
    const data = fs.readFileSync(scenarioPath, 'utf8');
    return JSON.parse(data);
}

function writeScenario(scenario) {
    const scenarioPath = path.join(SCENARIOS_DIR, `scenario-${scenario.id}.json`);
    fs.writeFileSync(scenarioPath, JSON.stringify(scenario, null, 2));
}

app.post('/api/scenarios', (req, res) => {
    try {
        const title = req.body?.title?.trim() || "Neimenovani scenarij";

        const files = fs.readdirSync(SCENARIOS_DIR);
        let maxId = 0;
        
        files.forEach(file => {
            const match = file.match(/scenario-(\d+)\.json/);
            if (match) {
                const id = parseInt(match[1], 10);
                if (id > maxId) maxId = id;
            }
        });

        const scenarioId = maxId + 1;

        const newScenario = {
            id: scenarioId,
            title: title,
            content: [
                { lineId: 1, nextLineId: null, text: "" }
            ]
        };

        writeScenario(newScenario);

        res.status(200).json(newScenario);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));


app.post('/api/scenarios/:scenarioId/lines/:lineId/lock', (req, res) => {
    try {
        const scenarioId = parseInt(req.params.scenarioId, 10);
        const lineId = parseInt(req.params.lineId, 10);
        const userId = req.body?.userId;
        const scenario = readScenario(scenarioId);

        // prvo cemo pronaci scenarij sa tim id
        if (!scenario) {
            return res.status(404).json({ message: 'Scenario ne postoji!' });
        }
        // zatim pronalazimo liniju sa tim id
        const line = scenario.content.find(l => l.lineId === lineId);
        if (!line) {
            return res.status(404).json({ message: 'Linija ne postoji!' });
        }
        
        // provjeravamo da li je linija vec zakljucana
        const existingLock = locks.find(lock => lock.scenarioId === scenarioId && lock.lineId === lineId);
        
        if (existingLock) {
            // ako je ista linija vec zakljucana od istog korisnika, dozvoljavamo
            if (existingLock.userId === userId) {
                return res.status(200).json({ message: "Linija je vec zakljucana od vas!" });
            }
            // ako je zakljucana od drugog korisnika, odbijamo
            return res.status(409).json({ message: "Linija je vec zakljucana od drugog korisnika!" });
        }
        
        // otkljucavamo sve prethodne linije ovog korisnika u ovom scenariju
        locks = locks.filter(lock => !(lock.userId === userId && lock.scenarioId === scenarioId));
        
        // zakljucavamo novu liniju
        locks.push({ scenarioId, lineId, userId });    
        return res.status(200).json({ message: "Linija je uspjesno zakljucana!" });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

app.put('/api/scenarios/:scenarioId/lines/:lineId', (req, res) => {
    try {
        // korisnik salje novi tekst za odgovarajucu liniju
        // server azurira podatke otkljucava liniju i biljezi promjenu koristenjem timestamp
        const scenarioId = parseInt(req.params.scenarioId, 10);
        const lineId = parseInt(req.params.lineId, 10);
        // tijelo zahtjeva je user id i newtext
        const { userId, newText } = req.body;
        // niz new text ne smije biti prazan
        if (!Array.isArray(newText) || newText.length === 0) {
            return res.status(400).json({ message: 'Niz new_text ne smije biti prazan!' });
        }
        const scenario = readScenario(scenarioId);
        
        // prvo cemo pronaci scenarij sa tim id
        if (!scenario) {
            return res.status(404).json({ message: 'Scenario ne postoji!' });
        }
        // zatim pronalazimo liniju sa tim id
        const line = scenario.content.find(l => l.lineId === lineId);
        const lineIndex = scenario.content.findIndex(l => l.lineId === lineId);
        if (!line) {
            return res.status(404).json({ message: 'Linija ne postoji!' });
        }
        // provjeravamo da li je linija vec zakljucana
        const lock = locks.find(l => l.lineId === lineId && l.scenarioId === scenarioId);
        if (!lock) return res.status(409).json({ message: "Linija nije zakljucana!" });
        if (lock.userId !== userId) return res.status(409).json({ message: "Linija je vec zakljucana!" });

        // azuriramo tekst linije
        const existingLineIds = scenario.content.map(l => l.lineId);
        const generateLineId = () => {
            let id = existingLineIds.length > 0 ? Math.max(...existingLineIds) + 1 : 1;
            existingLineIds.push(id);
            return id;
        };

        const nextLineIdOriginal = scenario.content[lineIndex].nextLineId;

        // funkcija za prelamanje teksta po 20 rijeci
        const wrapText = (text) => {
            if (!text || text.trim() === '') return [''];
            const words = text.trim().split(/\s+/);
            const wrapped = [];
            for (let i = 0; i < words.length; i += 20) {
                wrapped.push(words.slice(i, i + 20).join(' '));
            }
            return wrapped;
        };

        // sad azuriramo linije
        let newLines = [];
        newText.forEach(str => {
            const wrappedLines = wrapText(str);
            wrappedLines.forEach(wrappedStr => {
                newLines.push({
                    lineId: lineId === scenario.content[lineIndex].lineId && newLines.length === 0 
                        ? lineId
                        : generateLineId(),
                    nextLineId: null,
                    text: wrappedStr
                });
            });
        });

        for (let i = 0; i < newLines.length - 1; i++) {
            newLines[i].nextLineId = newLines[i + 1].lineId;
        }
        if (newLines.length > 0) {
            newLines[newLines.length - 1].nextLineId = nextLineIdOriginal;
        }
        scenario.content.splice(lineIndex, 1, newLines[0]);
        if (newLines.length > 1) {
            scenario.content.splice(lineIndex + 1, 0, ...newLines.slice(1));
        }

        locks = locks.filter(l => !(l.lineId === lineId && l.scenarioId === scenarioId));

        // spremanje u deltas.json
        const deltas = readDeltas();
        const timestamp = Math.floor(Date.now() / 1000);
        newLines.forEach(line => {
            deltas.push({
                scenarioId,
                type: "line_update",
                lineId: line.lineId,
                nextLineId: line.nextLineId,
                content: line.text,
                timestamp,
            });
        });
        writeDeltas(deltas);

        writeScenario(scenario);

        return res.status(200).json({ message: "Linija je uspjesno azurirana!" });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

app.post('/api/scenarios/:scenarioId/characters/lock', (req, res) => {
    try {
        const scenarioId = parseInt(req.params.scenarioId, 10);
        const { userId, characterName } = req.body;
        
        const scenario = readScenario(scenarioId);
        if (!scenario) {
            return res.status(404).json({ message: 'Scenario ne postoji!' });
        }

        // provjeravamo da li je lik vec zakljucan
        const existingLock = charLocks.find(
            lock => lock.scenarioId === scenarioId && 
                    lock.characterName === characterName
        );

        if (existingLock) {
            // ako je isto ime vec zakljucano od istog korisnika, dozvoljavamo
            if (existingLock.userId === userId) {
                return res.status(200).json({ message: "Ime lika je vec zakljucano od vas!" });
            }
            // ako je zakljucano od drugog korisnika, odbijamo
            return res.status(409).json({ message: "Ime lika je vec zakljucano od drugog korisnika!" });
        }

        // otkljucavamo sva prethodna imena likova ovog korisnika u ovom scenariju
        charLocks = charLocks.filter(
            lock => !(lock.userId === userId && lock.scenarioId === scenarioId)
        );

        // zakljucavamo novo ime lika
        charLocks.push({
            userId,
            scenarioId,
            characterName,
        });

        res.status(200).json({ message: "Ime lika je uspjesno zakljucano!" });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

app.post('/api/scenarios/:scenarioId/characters/update', (req, res) => {
    try {
        const scenarioId = parseInt(req.params.scenarioId, 10);
        const { userId, oldName, newName } = req.body;
        // prvo pronalazimo scenarij sa tim id
        const scenario = readScenario(scenarioId);
        if (!scenario) {
            return res.status(404).json({ message: 'Scenario ne postoji!' });
        }

        // primjenjuje novo ime na sve linije gdje se taj lik pojavljuje
        // prolazi kroz sve characters u scenariju i zamjenjuje oldname sa newname
        scenario.content.forEach(line => {
            if (line.text) {
                line.text = line.text.replace(new RegExp(oldName, 'g'), newName);
            }
        });
        // otkljucava staro ime lika
        charLocks = charLocks.filter(
            lock => !(lock.scenarioId === scenarioId && lock.characterName === oldName)
        );
        
        writeScenario(scenario);
        
        const deltas = readDeltas();
        const timestamp = Math.floor(Date.now() / 1000);

        deltas.push({
                scenarioId,
                type: "char_rename",
                oldName: oldName,
                newName: newName,
                timestamp,
            });

        writeDeltas(deltas);

        res.status(200).json({ message: "Ime lika je uspjesno promijenjeno!" });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Internal server error' });
    }
});


app.get('/api/scenarios/:scenarioId/deltas', (req, res) => {
    try {
        // trazimo sve promjene koje su se desile nakon odredjenog trenutka
        // vraca sve promjene gdje je timestamp > since i sortirane su rastuci po vremenu
        const since = parseInt(req.query.since, 10) || 0;
        const scenarioId = parseInt(req.params.scenarioId, 10);
        const scenario = readScenario(scenarioId);
        if (!scenario) {
            return res.status(404).json({ message: 'Scenario ne postoji!' });
        }

        const deltas = readDeltas();

        const filteredDeltas = deltas.filter (delta => 
            delta.scenarioId === scenarioId && delta.timestamp > since
        );
        filteredDeltas.sort((a, b) => a.timestamp - b.timestamp);
        const response = filteredDeltas.map(delta => {
            const deltaResponse = {
                type: delta.type,
                timestamp: delta.timestamp
            };

            if (delta.type === "line_update") {
                deltaResponse.lineId = delta.lineId;
                deltaResponse.nextLineId = delta.nextLineId;
                deltaResponse.content = delta.content;
            } else if (delta.type === "char_rename") {
                deltaResponse.oldName = delta.oldName;
                deltaResponse.newName = delta.newName;
            }

            return deltaResponse;
        });

        res.status(200).json({ deltas: response });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

app.get('/api/scenarios/:scenarioId', (req, res) => {
    try {
        // korisnik trazi sve podatke o specificnom scenariju, ukljucujuci naslov i sve linije teksta u ispravnom redoslijedu
        const scenarioId = parseInt(req.params.scenarioId, 10);
        const scenario = readScenario(scenarioId);
        if (!scenario) {
            return res.status(404).json({ message: 'Scenario ne postoji!' });
        }

        res.status(200).json({
            id: scenario.id,
            title: scenario.title,
            content: scenario.content
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Internal server error' });
    }
});