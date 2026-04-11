const http = require('http');
const baseurl = 'http://192.168.1.22/';
const fs = require('fs');
const mqtt = require('mqtt');
const mqtt_broker_file = '/home/jules/.credentials/mqtt/mqtt_broker.json';
let mqtt_client = null;
async function connect_mqtt(){
    const mqttdata = await fs.promises.readFile(mqtt_broker_file, 'utf8');
    const mqtt_spec = JSON.parse(mqttdata);
    // Create MQTT client - note this needs to be global scope
    mqtt_client = mqtt.connect(mqtt_spec.mqtt_broker);
    return new Promise((resolve, reject) => {
        mqtt_client.on('connect', () => {
            console.log("Connected to MQTT broker " + mqtt_spec.mqtt_broker);
            resolve(mqtt_client);
        });
        mqtt_client.on('error', (err) =>{
            reject(err);
        })
    });
}
let status;
async function get_status(){
    const url = baseurl + 'status';
    return new Promise((resolve, reject) => {
        http.get(url, (res) => {
            let data = '';
            res.on('data', (chunk) => {
                data += chunk;
            });
            res.on('end', () => {
                try {
                    const jsonData = JSON.parse(data);
                    resolve(jsonData);
                } catch (err) {
                    reject(err);
                }
            });
        }).on('error', (err) => {
            reject(err);
        });
    });
}
async function get_limit(){
    const url = baseurl + 'limit';
    return new Promise((resolve, reject) => {
        http.get(url, (res) => {
            let data = '';
            res.on('data', (chunk) => {
                data += chunk;
            });
            res.on('end', () => {
                try {
                    const jsonData = JSON.parse(data);
                    resolve(jsonData);
                } catch (err) {
                    reject(err);
                }
            });
        }).on('error', (err) => {
            reject(err);
        });
    });
}
async function get_override(){
    const url = baseurl + 'override';
    return new Promise((resolve, reject) => {
        http.get(url, (res) => {
            let data = '';
            res.on('data', (chunk) => {
                data += chunk;
            });
            res.on('end', () => {
                try {
                    const jsonData = JSON.parse(data);
                    resolve(jsonData);
                } catch (err) {
                    reject(err);
                }
            });
        }).on('error', (err) => {
            reject(err);
        });
    });
}

async function publish(){
    let status = await get_status();
    let limit = await get_limit();
    let override = await get_override();
    if ( override ){
        console.log(`override: ${JSON.stringify(override, null, 2)}`);
    }
    let summary = {
        local_time: status.time,
        temp: status.temp,
        pilot: status.pilot,
        vehicle: status.vehicle,
        manual_override: status.manual_override,
        freeram: status.freeram,
        divertmode: status.divertmode,
        max_current: status.max_current,
        voltage: status.voltage,
        grid_ie: status.grid_ie,
        amp: status.amp,
        power: status.power,
        limit_type: limit.type || 'none',
        limit_value: limit ? limit.value : null,
        limit_auto_release: limit ? limit.auto_release : 1,
        override_type: override.state || 'none',
        override_charge_current: override ? override.charge_current : null,
        override_auto_release: override ? override.auto_release : null,
    }
    mqtt_client.publish('evse/summary',JSON.stringify(summary));
    console.log(`evse/summary: ${JSON.stringify(summary, null, 2)}`);
}
async function run(){
    mqtt_client = await connect_mqtt();
    await publish();
    setInterval(publish, 30000);
}
run().then(() => {
    console.log('Finished');
}).catch((err) => {
    console.error(err.toString());
});
