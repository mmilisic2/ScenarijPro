// anonimna funkcija koja se odmah izvrsava i vraca objekat sa metodama za komunikaciju sa backendom
const PoziviAjax = (function() {
    return {
        postScenario: function (title, callback){
            var xhttp = new XMLHttpRequest();
            xhttp.onreadystatechange = function() {
                if (xhttp.readyState === 4) {
                    const statusniKod = xhttp.status;
                    let response = null;
                    try {
                        response = JSON.parse(xhttp.responseText);
                    } catch (e) {
                        console.error("Greska pri parsiranju JSON odgovora:", e);
                    }
                    callback(statusniKod, response);
                }
        };
        xhttp.open("POST", "/api/scenarios", true);
        // jer je post
        xhttp.setRequestHeader("Content-Type", "application/json;charset=UTF-8");
        xhttp.send(JSON.stringify({ title: title }));
    },
    // ovo je za zakljucavanje linije, uredjivanje linije
    lockLine : function (scenarioId, lineId, userId, callback){
        var xhttp = new XMLHttpRequest();
        xhttp.onreadystatechange = function() {
            if (xhttp.readyState === 4) {
                const statusniKod = xhttp.status;
                let response = null;
                try {
                    response = JSON.parse(xhttp.responseText);
                } catch (e) {
                    console.error("Greska pri parsiranju JSON odgovora:", e);
                }
                callback(statusniKod, response);
            }
        }
        xhttp.open("POST", "/api/scenarios/" + scenarioId + "/lines/" + lineId + "/lock", true);
        // jer je post
        xhttp.setRequestHeader("Content-Type", "application/json;charset=UTF-8");
        xhttp.send(JSON.stringify({ userId: userId }));
    },
    updateLine : function (scenarioId, lineId, userId, newText, callback){
        var xhttp = new XMLHttpRequest();
        xhttp.onreadystatechange = function(){
            if (xhttp.readyState === 4) {  
                const statusniKod = xhttp.status;
                let response = null;
                try {
                    response = JSON.parse(xhttp.responseText);
                } catch (e) {
                    console.error("Greska pri parsiranju JSON odgovora:", e);
                }
                callback(statusniKod, response);
        }
    }
    xhttp.open("PUT", "/api/scenarios/" + scenarioId + "/lines/" + lineId, true);
    xhttp.setRequestHeader("Content-Type", "application/json;charset=UTF-8");
    xhttp.send(JSON.stringify({ userId: userId, newText: newText }));
    },
    lockCharacter : function (scenarioId, characterName, userId, callback){
        var xhttp = new XMLHttpRequest();
        xhttp.onreadystatechange = function() {
            if (xhttp.readyState === 4) {
                const statusniKod = xhttp.status;
                let response = null;
                try {
                    response = JSON.parse(xhttp.responseText);
                } catch (e) {
                    console.error("Greska pri parsiranju JSON odgovora:", e);
                }
                callback(statusniKod, response); 
        }
    }
    xhttp.open("POST", "/api/scenarios/" + scenarioId + "/characters/lock", true);
    xhttp.setRequestHeader("Content-Type", "application/json;charset=UTF-8");
    xhttp.send(JSON.stringify({ userId: userId, characterName: characterName }));
    },
    updateCharacter : function (scenarioId, userId, oldName, newName, callback) {
        var xhttp = new XMLHttpRequest();
        xhttp.onreadystatechange = function() {
            if (xhttp.readyState === 4) {
                const statusniKod = xhttp.status;
                let response = null;   
                try {
                    response = JSON.parse(xhttp.responseText);
                } catch (e) {
                    console.error("Greska pri parsiranju JSON odgovora:", e);
                }
                callback(statusniKod, response);
            }
    }
    xhttp.open("POST", "/api/scenarios/" + scenarioId + "/characters/update", true);
    xhttp.setRequestHeader("Content-Type", "application/json;charset=UTF-8");
    xhttp.send(JSON.stringify({ userId: userId, oldName: oldName, newName: newName }));
    },
    getDeltas : function (scenarioId, since, callback){
        var xhttp = new XMLHttpRequest();
        xhttp.onreadystatechange = function() {
            if (xhttp.readyState === 4) {
                const statusniKod = xhttp.status;
                let response = null;
                try {
                    response = JSON.parse(xhttp.responseText);
                } catch (e) {
                    console.error("Greska pri parsiranju JSON odgovora:", e);
                }
                callback(statusniKod, response);
            }
        }
        xhttp.open("GET", "/api/scenarios/" + scenarioId + "/deltas?since=" + since, true);
        xhttp.send();
    },
    getScenario : function (scenarioId, callback){
        var xhttp = new XMLHttpRequest();
        xhttp.onreadystatechange = function() {
            if (xhttp.readyState === 4) {
                const statusniKod = xhttp.status;
                let response = null;
                try {
                    response = JSON.parse(xhttp.responseText);
                } catch (e) {
                    console.error("Greska pri parsiranju JSON odgovora:", e);
                }
                callback(statusniKod, response);
            }
        }
        xhttp.open("GET", "/api/scenarios/" + scenarioId, true);
        xhttp.send();
    }
};
})();