const express = require('express');

const app = express();
app.use(express.json());
const path = require('path');

app.use(express.static(path.join(__dirname, 'public')));
app.use('/js', express.static(path.join(__dirname, 'js')));

let locks = [];
let charLocks = [];

const { Scenario, Line, Delta, Checkpoint, sequelize } = require('./models');
const { Op } = require('sequelize');

async function initializeDatabase() {
    try {
        await sequelize.sync({ force: true });
        
        const scenario = await Scenario.create({ 
            id: 1, 
            title: "Potraga za izgubljenim ključem" 
        });

        await Line.bulkCreate([
            { scenarioId: 1, lineId: 1, text: 'NARATOR: Sunce je polako zalazilo nad starim gradom.', nextLineId: 2 },
            { scenarioId: 1, lineId: 2, text: 'ALICE: Jesi li siguran da je ključ ostao u biblioteci?', nextLineId: 3 },
            { scenarioId: 1, lineId: 3, text: 'BOB: To je posljednje mjesto gdje sam ga vidio prije nego što je pala noć.', nextLineId: 4 },
            { scenarioId: 1, lineId: 4, text: 'ALICE: Moramo požuriti prije nego što čuvar zaključa glavna vrata.', nextLineId: 5 },
            { scenarioId: 1, lineId: 5, text: 'BOB: Čekaj, čuješ li taj zvuk iza polica?', nextLineId: 6 },
            { scenarioId: 1, lineId: 6, text: 'NARATOR: Iz sjene se polako pojavila nepoznata figura.', nextLineId: null }
        ]);

        console.log('Baza popunjena podacima za testS3');
    } catch (error) {
        console.error('Greška:', error);
        throw error;
    }
}

app.post('/api/scenarios', async (req, res) => {
    try {
        const title = req.body?.title?.trim() || "Neimenovani scenarij";

        const scenario = await Scenario.create({ title });

        await Line.create({
            lineId: 1,
            nextLineId: null,
            text: "",
            scenarioId: scenario.id
        });

        res.status(200).json({
            id: scenario.id,
            title: scenario.title,
            content: [
                { lineId: 1, nextLineId: null, text: "" }
            ]
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

app.post('/api/scenarios/:scenarioId/lines/:lineId/lock', async (req, res) => {
    try {
        const scenarioId = parseInt(req.params.scenarioId, 10);
        const lineId = parseInt(req.params.lineId, 10);
        const userId = req.body?.userId;
        const scenario = await Scenario.findByPk(scenarioId, {
        include: [{ model: Line, as: 'lines' }]
        });

        // prvo cemo pronaci scenarij sa tim id
        if (!scenario) {
            return res.status(404).json({ message: 'Scenario ne postoji!' });
        }
        // zatim pronalazimo liniju sa tim id
        const line = scenario.lines.find(l => l.lineId === lineId);
        if (!line) {
            return res.status(404).json({ message: 'Linija ne postoji!' });
        }
        
        // provjeravamo da li je linija vec zakljucana
        const existingLock = locks.find(lock => lock.scenarioId === scenarioId && lock.lineId === lineId);
        
        if (existingLock) {
            // ako je ista linija vec zakljucana od istog korisnika, dozvoljavamo
            if (existingLock.userId === userId) {
                return res.status(200).json({ message: "Linija je uspjesno zakljucana!" });
            }
            // ako je zakljucana od drugog korisnika, odbijamo
            return res.status(409).json({ message: "Linija je vec zakljucana!" });
        }
                
        // otkljucavamo sve prethodne linije ovog korisnika u ovom scenariju
        locks = locks.filter(lock => lock.userId !== userId);

        // zakljucavamo novu liniju
        locks.push({ scenarioId, lineId, userId });    
        return res.status(200).json({ message: "Linija je uspjesno zakljucana!" });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

app.put('/api/scenarios/:scenarioId/lines/:lineId', async (req, res) => {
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

        const scenario = await Scenario.findByPk(scenarioId, {
        include: [{ model: Line, as: 'lines' }]
        });

        // prvo cemo pronaci scenarij sa tim id
        if (!scenario) {
            return res.status(404).json({ message: 'Scenario ne postoji!' });
        }
        // zatim pronalazimo liniju sa tim id
        const line = scenario.lines.find(l => l.lineId === lineId);
        const lineIndex = scenario.lines.findIndex(l => l.lineId === lineId);
        if (!line) {
            return res.status(404).json({ message: 'Linija ne postoji!' });
        }
        // provjeravamo da li je linija vec zakljucana
        const lock = locks.find(l => l.lineId === lineId && l.scenarioId === scenarioId);
        if (!lock) return res.status(409).json({ message: "Linija nije zakljucana!" });
        if (lock.userId !== userId) return res.status(409).json({ message: "Linija je vec zakljucana!" });

        // azuriramo tekst linije
        const existingLineIds = scenario.lines.map(l => l.lineId);
        const generateLineId = () => {
            let id = existingLineIds.length > 0 ? Math.max(...existingLineIds) + 1 : 1;
            existingLineIds.push(id);
            return id;
        };

        const nextLineIdOriginal = scenario.lines[lineIndex].nextLineId;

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
                    lineId: lineId === scenario.lines[lineIndex].lineId && newLines.length === 0 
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

        await Line.destroy({
            where: { scenarioId, lineId }
        });

        for (const nl of newLines) {
            await Line.create({
                scenarioId,
                lineId: nl.lineId,
                text: nl.text,
                nextLineId: nl.nextLineId
            });
        }

        locks = locks.filter(l => !(l.lineId === lineId && l.scenarioId === scenarioId));

        const timestamp = Math.floor(Date.now() / 1000);
        for (const line of newLines) {
            await Delta.create({
                scenarioId,
                type: "line_update",
                lineId: line.lineId,
                nextLineId: line.nextLineId,
                content: line.text,
                timestamp
            });
        }

        return res.status(200).json({ message: "Linija je uspjesno azurirana!" });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Internal server error' });
    }
});


app.post('/api/scenarios/:scenarioId/characters/lock', async (req, res) => {
    try {
        const scenarioId = parseInt(req.params.scenarioId, 10);
        const { userId, characterName } = req.body;
        
        const scenario = await Scenario.findByPk(scenarioId);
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
                return res.status(200).json({ message: "Ime lika je vec zakljucano!" });
            }
            // ako je zakljucano od drugog korisnika, odbijamo
            return res.status(409).json({ message: "Konflikt! Ime lika je vec zakljucano!" });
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

app.post('/api/scenarios/:scenarioId/characters/update', async (req, res) => {
    try {
        const scenarioId = parseInt(req.params.scenarioId, 10);
        const { userId, oldName, newName } = req.body;
        // prvo pronalazimo scenarij sa tim id
        const scenario = await Scenario.findByPk(scenarioId);
        if (!scenario) {
            return res.status(404).json({ message: 'Scenario ne postoji!' });
        }

        const lock = charLocks.find(
            l => l.scenarioId === scenarioId && l.characterName === oldName
        );
        if (!lock || lock.userId !== userId) {
        return res.status(409).json({ message: "Konflikt! Ime lika je vec zakljucano!" });
        }

        // primjenjuje novo ime na sve linije gdje se taj lik pojavljuje
        // prolazi kroz sve characters u scenariju i zamjenjuje oldname sa newname
        const lines = await Line.findAll({ where: { scenarioId } });

        for (const line of lines) {
            if (line.text) {
                const newText = line.text.replace(new RegExp(oldName, 'g'), newName);
                await line.update({ text: newText });
            }
        }

        // otkljucava staro ime lika
        charLocks = charLocks.filter(
            lock => !(lock.scenarioId === scenarioId && lock.characterName === oldName)
        );

        const timestamp = Math.floor(Date.now() / 1000);

        await Delta.create({
            scenarioId,
            type: "char_rename",
            oldName: oldName,
            newName: newName,
            timestamp
        });

        res.status(200).json({ message: "Ime lika je uspjesno promijenjeno!" });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

app.get('/api/scenarios/:scenarioId/deltas', async (req, res) => {
    try {
        // trazimo sve promjene koje su se desile nakon odredjenog trenutka
        // vraca sve promjene gdje je timestamp > since i sortirane su rastuci po vremenu
        const since = parseInt(req.query.since, 10) || 0;
        const scenarioId = parseInt(req.params.scenarioId, 10);
        const scenario = await Scenario.findByPk(scenarioId);
        if (!scenario) {
            return res.status(404).json({ message: 'Scenario ne postoji!' });
        }

        const deltas = await Delta.findAll({
            where: {
                scenarioId,
                timestamp: { [Op.gt]: since }
            },
            order: [['timestamp', 'ASC']]
        });

        const response = deltas.map(delta => {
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

app.get('/api/scenarios/:scenarioId', async (req, res) => {
    try {
        // korisnik trazi sve podatke o specificnom scenariju, ukljucujuci naslov i sve linije teksta u ispravnom redoslijedu
        const scenarioId = parseInt(req.params.scenarioId, 10);
        const scenario = await Scenario.findByPk(scenarioId, {
        include: [{ model: Line, as: 'lines' }]
        });
        if (!scenario) {
            return res.status(404).json({ message: 'Scenario ne postoji!' });
        }

        const content = scenario.lines
        .map(l => ({ lineId: l.lineId, text: l.text, nextLineId: l.nextLineId }))
        .sort((a, b) => a.lineId - b.lineId);
        
        res.status(200).json({
            id: scenario.id,
            title: scenario.title,
            content
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Internal server error' });
    }
});


app.post('/api/scenarios/:scenarioId/checkpoint', async (req, res) => {
  try {
    const scenarioId = parseInt(req.params.scenarioId, 10);

    const scenario = await Scenario.findByPk(scenarioId);
    if (!scenario) {
      return res.status(404).json({ message: "Scenario ne postoji!" });
    }

    const timestamp = Math.floor(Date.now() / 1000);

    await Checkpoint.create({
      scenarioId,
      timestamp
    });

    return res.status(200).json({
      message: "Checkpoint je uspjesno kreiran!"
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

app.get('/api/scenarios/:scenarioId/checkpoints', async (req, res) => {
  try {
    const scenarioId = parseInt(req.params.scenarioId, 10);

    const scenario = await Scenario.findByPk(scenarioId);
    if (!scenario) {
      return res.status(404).json({ message: "Scenario ne postoji!" });
    }

    const checkpoints = await Checkpoint.findAll({
      where: { scenarioId },
      order: [['timestamp', 'ASC']]
    });

    const response = checkpoints.map(c => ({
      id: c.id,
      timestamp: c.timestamp
    }));

    res.status(200).json(response);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

app.get('/api/scenarios/:scenarioId/restore/:checkpointId', async (req, res) => {
  try {
    const scenarioId = parseInt(req.params.scenarioId, 10);
    const checkpointId = parseInt(req.params.checkpointId, 10);

    const scenario = await Scenario.findByPk(scenarioId);
    if (!scenario) {
      return res.status(404).json({ message: 'Scenario ne postoji!' });
    }

    const checkpoint = await Checkpoint.findByPk(checkpointId);
    if (!checkpoint) {
      return res.status(404).json({ message: 'Checkpoint ne postoji!' });
    }

    if (checkpoint.scenarioId !== scenarioId) {
      return res.status(400).json({ message: 'Checkpoint ne pripada ovom scenariju!' });
    }

    const initialLines = await Line.findAll({
      where: { scenarioId },
      order: [['lineId', 'ASC']]
    });

    let content = initialLines.map(l => ({
      lineId: l.lineId,
      nextLineId: l.nextLineId,
      text: l.text
    }));

    const { Op } = require('sequelize');
    const deltas = await Delta.findAll({
      where: {
        scenarioId,
        timestamp: { [Op.lte]: checkpoint.timestamp }
      },
      order: [['timestamp', 'ASC'], ['id', 'ASC']]
    });

    deltas.forEach(delta => {
      if (delta.type === "line_update") {
        const existingIndex = content.findIndex(l => l.lineId === delta.lineId);

        const newLine = {
          lineId: delta.lineId,
          nextLineId: delta.nextLineId,
          text: delta.content
        };

        if (existingIndex >= 0) {
          content[existingIndex] = newLine;
        } else {
          content.push(newLine);
        }
      } else if (delta.type === "char_rename") {
        content.forEach(line => {
          if (line.text) {
            line.text = line.text.replace(
              new RegExp(delta.oldName, 'g'),
              delta.newName
            );
          }
        });
      }
    });

    function orderLines(lines) {
      const map = new Map();
      lines.forEach(l => map.set(l.lineId, l));

      const pointed = new Set(lines.map(l => l.nextLineId).filter(id => id !== null));
      let start = lines.find(l => !pointed.has(l.lineId));

      const ordered = [];
      while (start) {
        ordered.push(start);
        start = map.get(start.nextLineId);
      }

      return ordered;
    }

    content = orderLines(content);

    res.status(200).json({
      id: scenario.id,
      title: scenario.title,
      content
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

const PORT = process.env.PORT || 3000;

initializeDatabase().then(() => {
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
}).catch(error => {
    console.error('Failed to initialize database:', error);
    process.exit(1);
});