let EditorTeksta = function (divElement) {
    if (!(divElement instanceof HTMLElement)) {
        throw new Error("Pogresan tip elementa!");
    }

    if (divElement.tagName !== "DIV") {
        throw new Error("Pogresan tip elementa!");
    }

    if (divElement.getAttribute("contenteditable") !== "true") {
        throw new Error("Neispravan DIV, ne posjeduje contenteditable atribut!");
    }

    let divRef = divElement;
    
    let _getTextNodes = function(root) {
        let textNodes = [];
        for (let child of root.childNodes) {
            if (child.nodeType === Node.TEXT_NODE) {
                textNodes.push(child);
            } else {
                textNodes = textNodes.concat(_getTextNodes(child));
            }
        }
        return textNodes;
    };

    let _isNodeBold = function(node) {
        let el = node.parentElement;
        while (el) {
            if (el.tagName === "B" || el.tagName === "STRONG") return true;
            el = el.parentElement;
        }
        return false;
    };

    let _isNodeItalic = function(node) {
        let el = node.parentElement;
        while (el) {
            if (el.tagName === "I" || el.tagName === "EM") return true;
            el = el.parentElement;
        }
        return false;
    };

    function jeNaslovScene(tekst) {
        if (!tekst || typeof tekst !== 'string') return false;
        const trimiraniTekst = tekst.trim();
        if (!/^[A-ZŠĐČĆŽ\s\.\-]+$/.test(trimiraniTekst)) return false;
        if (!/^(INT\.|EXT\.)/.test(trimiraniTekst)) return false;
        if (!/\-\s+(DAY|NIGHT|AFTERNOON|MORNING|EVENING)$/.test(trimiraniTekst)) return false;
        return true;
    }

    function jeLinijaUZagradama(line) {
        return /^\(.*\)$/.test((line || "").trim());
    }

    function jeUlogaLinija(line) {
        return /^[A-ZŠĐČĆŽ\s]+$/.test(line) && /[A-ZŠĐČĆŽ]/.test(line);
    }

    let dajBrojRijeci = function() {
        const rijecRegex = /[a-zA-ZšđčćžŠĐČĆŽ]+(?:[-'][a-zA-ZšđčćžŠĐČĆŽ]+)*/g;
        
        let ukupno = 0, boldiranih = 0, italic = 0;

        let tekst = divRef.textContent;
        tekst = tekst.replace(/<\/?[a-zA-Z][^>]*>/g, '');
        
        let match;
        const rijeci = [];
        const originalTekst = divRef.textContent;
        rijecRegex.lastIndex = 0;
        
        while ((match = rijecRegex.exec(originalTekst)) !== null) {
            const rijec = match[0];
            const pocetakRijeci = match.index;
            const krajRijeci = pocetakRijeci + rijec.length;

            const prethodniTekst = originalTekst.substring(Math.max(0, pocetakRijeci - 50), pocetakRijeci);
            const sljedeciTekst = originalTekst.substring(krajRijeci, Math.min(originalTekst.length, krajRijeci + 50));
            
            const posljednjiOtvoreni = prethodniTekst.lastIndexOf('<');
            const posljednjiZatvoreni = prethodniTekst.lastIndexOf('>');
            const sljedeciZatvoreni = sljedeciTekst.indexOf('>');
            const sljedeciOtvoreni = sljedeciTekst.indexOf('<');
            
            const unutarTaga = (posljednjiOtvoreni > posljednjiZatvoreni) && 
                               (sljedeciZatvoreni !== -1 && (sljedeciOtvoreni === -1 || sljedeciZatvoreni < sljedeciOtvoreni));
            
            if (unutarTaga) {
                continue;
            }
            
            rijeci.push({ pocetakRijeci, krajRijeci });
        }
        
        for (const { pocetakRijeci, krajRijeci } of rijeci) {
            ukupno++;
            
            const jeCijelaBold = _isCompletelyFormatted(pocetakRijeci, krajRijeci, 'bold');
            const jeCijelaItalic = _isCompletelyFormatted(pocetakRijeci, krajRijeci, 'italic');
            
            if (jeCijelaBold) boldiranih++;
            if (jeCijelaItalic) italic++;
        }

        return { ukupno: ukupno, boldiranih: boldiranih, italic: italic };
    };
    
    let _isCompletelyFormatted = function(startOffset, endOffset, formatType) {
        const textNodes = _getTextNodes(divRef);
        let currentOffset = 0;
        
        for (let node of textNodes) {
            const nodeLength = node.textContent.length;
            const nodeStart = currentOffset;
            const nodeEnd = currentOffset + nodeLength;
            
            if (nodeEnd > startOffset && nodeStart < endOffset) {
                const overlapStart = Math.max(0, startOffset - nodeStart);
                const overlapEnd = Math.min(nodeLength, endOffset - nodeStart);
                
                const isFormatted = formatType === 'bold' 
                    ? _isNodeBold(node) 
                    : _isNodeItalic(node);
                
                if (!isFormatted) {
                    return false;
                }
            }
            
            currentOffset += nodeLength;
            
            if (currentOffset >= endOffset) {
                break;
            }
        }
        
        return true;
    };

    function dajUloge() {
        if (!divRef) return [];

        const sveLinije = divRef.innerText
            .split(/\r?\n/)
            .map(l => l.trim());

        const uloge = [];
        const setUloga = new Set();

        for (let i = 0; i < sveLinije.length; i++) {
            const linija = sveLinije[i];

            if (!jeUlogaLinija(linija)) continue;
            if (linija.length === 0) continue;

            let imaGovor = false;
            for (let j = i + 1; j < sveLinije.length; j++) {
                const sljedeca = sveLinije[j];
                if (sljedeca === "") continue;
                if (jeUlogaLinija(sljedeca)) break;
                if (!jeLinijaUZagradama(sljedeca)) {
                    imaGovor = true;
                    break;
                }
            }

            if (imaGovor && !setUloga.has(linija)) {
                setUloga.add(linija);
                uloge.push(linija);
            }
        }

        const pogresne = new Set(pogresnaUloga());
        return uloge.filter(uloga => !pogresne.has(uloga));
    }

    let pogresnaUloga = function() {
        const lines = divRef.innerText.split('\n').map(l => l.trim());
        const ulogeBrojac = new Map();
        
        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            
            if (
                /^[A-ZŠĐČĆŽ\s]+$/.test(line) &&
                /[A-ZŠĐČĆŽ]/.test(line) &&
                line !== ''
            ) {   
                if (jeNaslovScene(line)) {
                    continue;
                }
                
                let nextNonEmpty = "";
                for (let j = i + 1; j < lines.length; j++) {
                    if (lines[j] !== "") {
                        nextNonEmpty = lines[j];
                        break;
                    }
                }
                
                if (nextNonEmpty !== '' && !/^[A-ZŠĐČĆŽ\s]+$/.test(nextNonEmpty)) {
                    ulogeBrojac.set(line, (ulogeBrojac.get(line) || 0) + 1);
                }
            }
        }
        
        const uloge = Array.from(ulogeBrojac.keys());
        const potencijalnoPogresne = new Set();
        
        function suVrloSlicna(a, b) {
            if (a === b) return false;

            let maxDiff = (a.length > 5 && b.length > 5) ? 2 : 1;

            if (Math.abs(a.length - b.length) > maxDiff)
                return false;

            let i = 0, j = 0, diff = 0;

            while (i < a.length && j < b.length) {
                if (a[i] === b[j]) {
                    i++; j++;
                } else {
                    diff++;
                    if (diff > maxDiff) return false;

                    if (a.length > b.length) i++;
                    else if (b.length > a.length) j++;
                    else { i++; j++; }
                }
            }

            diff += (a.length - i) + (b.length - j);

            return diff <= maxDiff;
        }

        for (const imeA of uloge) {
            const brojA = ulogeBrojac.get(imeA);
            
            for (const imeB of uloge) {
                if (imeA === imeB) continue;
                
                const brojB = ulogeBrojac.get(imeB);

                if (
                    suVrloSlicna(imeA, imeB) &&
                    brojB >= 4 &&
                    brojB - brojA >= 3
                ) {
                    potencijalnoPogresne.add(imeA);
                    break;
                }
            }
        }
        
        return Array.from(potencijalnoPogresne);
    };

    let brojLinijaTeksta = function(uloga) {
        if (!uloga) return 0;

        const pogresne = new Set(pogresnaUloga());
        const target = uloga.toUpperCase();
        if (pogresne.has(target)) {
            return 0;
        }

        const lines = divRef.innerText
            .split("\n")
            .map(l => l.trim());

        let ukupno = 0;
        let aktivnaUloga = false;

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];

            if (/^[A-ZŠĐČĆŽ\s]+$/.test(line) && line !== "") {

                if (jeNaslovScene(line)) {
                    aktivnaUloga = false;
                    continue;
                }

                if (pogresne.has(line)) {
                    aktivnaUloga = false;
                    continue;
                }

                let nextNonEmpty = "";
                for (let j = i + 1; j < lines.length; j++) {
                    if (lines[j] !== "") {
                        nextNonEmpty = lines[j];
                        break;
                    }
                }

                if (nextNonEmpty !== "" && !/^[A-ZŠĐČĆŽ\s]+$/.test(nextNonEmpty)) {
                    aktivnaUloga = (line.toUpperCase() === target);
                    continue;
                }
            }

            if (aktivnaUloga) {
                if (line === "") continue;
                if (/^\(.*\)$/.test(line)) continue;
                if (jeNaslovScene(line)) {
                    aktivnaUloga = false;
                    continue;
                }

                let nextNonEmpty = "";
                for (let j = i + 1; j < lines.length; j++) {
                    if (lines[j] !== "") {
                        nextNonEmpty = lines[j];
                        break;
                    }
                }

                if (
                    /^[A-ZŠĐČĆŽ\s]+$/.test(line) &&
                    nextNonEmpty !== "" &&
                    !/^[A-ZŠĐČĆŽ\s]+$/.test(nextNonEmpty)
                ) {
                    aktivnaUloga = false;
                    continue;
                }

                ukupno++;
            }
        }

        return ukupno;
    };

    let scenarijUloge = function(paramUloga) {
        if (!paramUloga) return [];

        const pogresne = new Set(pogresnaUloga());
        const target = paramUloga.toUpperCase();
        if (pogresne.has(target)) {
            return [];
        }

        const lines = divRef.innerText.split("\n").map(l => l.trim());
        const rezultati = [];
        let trenutnaScena = null;
        let i = 0;

        const sveReplike = [];

        while (i < lines.length) {
            let line = lines[i];

            if (jeNaslovScene(line)) {
                trenutnaScena = line;
                i++;
                continue;
            }

            if (jeUlogaLinija(line)) {
                if (jeNaslovScene(line)) {
                    i++;
                    continue;
                }

                let nextNonEmpty = "";
                for (let j = i + 1; j < lines.length; j++) {
                    if (lines[j] !== "") {
                        nextNonEmpty = lines[j];
                        break;
                    }
                }

                if (
                    nextNonEmpty === "" ||
                    /^[A-ZŠĐČĆŽ\s]+$/.test(nextNonEmpty) ||
                    jeNaslovScene(nextNonEmpty)
                ) {
                    i++;
                    continue;
                }

                let ulogaTekst = line;

                if (pogresne.has(ulogaTekst)) {
                    i++;
                    continue;
                }

                let linijeBloka = [];
                let startIdx = i;
                i++;

                while (i < lines.length) {
                    let govLine = lines[i].trim();

                    if (jeNaslovScene(govLine)) break;
                    if (jeUlogaLinija(govLine)) break;
                    if (!jeLinijaUZagradama(govLine) && govLine !== '') {
                        linijeBloka.push(govLine);
                    }

                    i++;
                }

                if (linijeBloka.length > 0) {
                    sveReplike.push({
                        uloga: ulogaTekst,
                        linije: linijeBloka,
                        scena: trenutnaScena,
                        startIdx: startIdx
                    });
                }
            } else {
                i++;
            }
        }

        for (let idx = 0; idx < sveReplike.length; idx++) {
            const replika = sveReplike[idx];

            if (replika.uloga.toUpperCase() === target) {
                let prethodni = null;
                for (let j = idx - 1; j >= 0; j--) {
                    if (sveReplike[j].scena === replika.scena) {
                        prethodni = sveReplike[j];
                        break;
                    }
                }

                let sljedeci = null;
                for (let j = idx + 1; j < sveReplike.length; j++) {
                    if (sveReplike[j].scena === replika.scena) {
                        sljedeci = sveReplike[j];
                        break;
                    }
                }

                let pozicijaUTekstu = 1;
                for (let j = 0; j < idx; j++) {
                    if (sveReplike[j].scena === replika.scena) pozicijaUTekstu++;
                }

                rezultati.push({
                    scena: replika.scena,
                    pozicijaUTekstu: pozicijaUTekstu,
                    prethodni: prethodni ? { uloga: prethodni.uloga, linije: prethodni.linije } : null,
                    trenutni: { uloga: replika.uloga, linije: replika.linije },
                    sljedeci: sljedeci ? { uloga: sljedeci.uloga, linije: sljedeci.linije } : null
                });
            }
        }

        return rezultati;
    };

    let grupisiUloge = function () {
        const text = divRef.innerText || "";
        const lines = text.split(/\r?\n/).map(l => l.trim());
        const rezultat = [];

        const pogresne = new Set(pogresnaUloga());

        const linijaJeVelikaSlova = (l) => {
            if (!l) return false;
            const t = l.trim();
            return /^[A-ZŠĐČĆŽ\s]+$/.test(t) && /[A-ZŠĐČĆŽ]/.test(t);
        };

        const jeZagrada = (l) => {
            if (!l) return false;
            return /^\(.*\)$/.test(l.trim());
        };

        const nadjiPrvuNepraznuLiniju = (startIndex) => {
            for (let j = startIndex; j < lines.length; j++) {
                if (lines[j] !== "") {
                    return lines[j];
                }
            }
            return "";
        };

        const jeUlogaLinijaLocal = (linija, indexLinije) => {
            const a = (linija || "").trim();
            if (a === "") return false;
            if (!/^[A-ZŠĐČĆŽ\s]+$/.test(a)) return false;
            if (jeNaslovScene(a)) return false;

            const b = nadjiPrvuNepraznuLiniju(indexLinije + 1);

            if (b === "") return false;
            if (/^[A-ZŠĐČĆŽ\s]+$/.test(b)) return false;

            return true;
        };

        let trenutnaScena = null;
        let trenutniSegment = null;

        const zapocniScenu = (naslov) => {
            trenutnaScena = { naslov: naslov.trim(), segmenti: [] };
        };

        const zapocniSegment = () => {
            trenutniSegment = { blokovi: [] };
        };

        const zavrsiSegment = () => {
            if (!trenutniSegment) return;
            const vidjene = new Set();
            const uloge = [];

            for (const blok of trenutniSegment.blokovi) {
                if (pogresne.has(blok.uloga)) continue;

                if (!vidjene.has(blok.uloga)) {
                    uloge.push(blok.uloga);
                    vidjene.add(blok.uloga);
                }
            }

            if (uloge.length > 0 && trenutnaScena) {
                rezultat.push({
                    scena: trenutnaScena.naslov,
                    segment: trenutnaScena.segmenti.length + 1,
                    uloge: uloge
                });
            }

            if (trenutnaScena) trenutnaScena.segmenti.push(trenutniSegment);
            trenutniSegment = null;
        };

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];

            if (line === "") {
                continue;
            }

            if (jeNaslovScene(line)) {
                if (trenutniSegment) zavrsiSegment();
                zapocniScenu(line);
                continue;
            }

            if (!trenutnaScena) {
                zapocniScenu("");
            }

            if (jeUlogaLinijaLocal(line, i)) {
                if (pogresne.has(line)) continue;

                if (!trenutniSegment) zapocniSegment();
                trenutniSegment.blokovi.push({ uloga: line, linije: [] });
                continue;
            }

            if (jeZagrada(line)) continue;

            if (trenutniSegment && trenutniSegment.blokovi.length > 0) {
                const izgledaKaoGovor =
                    !/^[A-ZŠĐČĆŽ\s]+$/.test(line) || jeZagrada(line);

                if (izgledaKaoGovor) {
                    trenutniSegment.blokovi[trenutniSegment.blokovi.length - 1].linije.push(line);
                    continue;
                } else {
                    zavrsiSegment();
                    continue;
                }
            }
        }

        if (trenutniSegment) zavrsiSegment();

        return rezultat;
    };

    let formatirajTekst = function(komanda) {
        const sel = window.getSelection();

        if (!sel || sel.rangeCount === 0 || sel.isCollapsed) {
            return false;
        }

        const range = sel.getRangeAt(0);

        if (!divRef.contains(range.commonAncestorContainer)) {
            return false;
        }

        if (komanda !== "bold" && komanda !== "italic" && komanda !== "underline") {
            return false;
        }

        document.execCommand(komanda, false, null);

        return true;
    };

    return {
        dajBrojRijeci: dajBrojRijeci,
        dajUloge: dajUloge,
        pogresnaUloga: pogresnaUloga,
        brojLinijaTeksta: brojLinijaTeksta,
        scenarijUloge: scenarijUloge,
        grupisiUloge: grupisiUloge,
        formatirajTekst: formatirajTekst
    };
};