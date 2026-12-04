async function getFeatures() {

    // TODO 1: Obtener los datos desde KUNNA.
    const now = new Date();
    const predictionDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    if (now.getHours() >= 23) {
        predictionDate.setUTCDate(predictionDate.getUTCDate() + 1);
    }

    const timeEnd = new Date(predictionDate);
    const timeStart = new Date(timeEnd);
    timeStart.setUTCDate(timeStart.getUTCDate() - 3);

    const response = await fetch(process.env.KUNNA_URL, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'x-token-open-api': process.env.TOKEN
        },
        body: JSON.stringify({
            time_range: {
                start: timeStart.toISOString(),
                end: timeEnd.toISOString()
            },
            aggregation: {
                operations: 'sum',
                interval_minutes: 1440,
                group_by: 'device_id'
            },
            filters: [
                { field: 'device_id', values: [process.env.KUNNA_ALIAS] },
                { field: 'magnitude', values: ['electricityfacility'] }
            ],
            export_format: 'json'
        })
    });

    if (!response.ok) {
        throw new Error(`KUNNA_BAD_STATUS: ${response.status}`);
    }

    const data = await response.json();

    // TODO 2: Procesar los datos recibidos.
    const measurements = data.data.records
        .map(r => ({
            timestamp: new Date(r.timestamp),
            consumption: Number(r.value)
        }))
        .sort((a, b) => b.timestamp - a.timestamp)
        .slice(0, 3);

    if (measurements.length < 3) {
        throw new Error(`Se esperaban 3 medidas y llegaron ${measurements.length}`);
    }

    // TODO 3: Construir el vector de siete features.
    const features = [
        measurements[0].consumption,
        measurements[1].consumption,
        measurements[2].consumption,
        predictionDate.getUTCHours(),
        (predictionDate.getUTCDay() + 6) % 7, // Lunes=0 .. Domingo=6
        predictionDate.getUTCMonth() + 1,     // Mes 1-12
        predictionDate.getUTCDate()
    ];

    // TODO 4: Devolver el vector.
    return {
        source: 'KUNNA',
        deviceId: process.env.KUNNA_ALIAS,
        magnitude: 'electricityfacility',
        metric: 'kWh',
        timeStart,
        timeEnd,
        predictionDate,
        measurements,
        features,
        featureCount: features.length
    };
}

module.exports = {
    getFeatures
};