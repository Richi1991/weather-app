export interface CurrentGrid {
    latitud: number;
    longitud: number;
    timestamp: string;
    temperature2m: number;
    apparentTemperature: number;
    relativeHumidity2m: number;
    dewpoint2m: number;
    precipitacion: number;
    rain: number;
    snowfall: number;
    windspeed10m: number;
    windgusts10m: number;
    winddirection10m: number;
    surfacePressure: number;
    cloudcover: number;
    visibility: number;
    shortwaveRadiation: number;
    uvIndex: number;
    weathercode: number;
    isDay: boolean;
}