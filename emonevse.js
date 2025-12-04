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
function init_status(){
    let d = new Date();
    status={
        local_time: d.toIS,
        temp: 0,
        pilot: 32,
        vehicle: 0,
        manual_override: 0,
        freeram: 200000,
        divertmode: 1,
        max_current:32,
        voltage: 240,
        grid_ie: 0,
        amp: 0,
        power: 0,
        limit_type: "none" ,
        limit_value: 0,
        limit_auto_release: true,
        override_state: "active",
        override_charge_current: 32,
        override_auto_release: true,
        override_type: null
    };
}
function publish(){
    if ( !status.local_time ){
        let d = new Date();
        status.local_time = d.toISOString();
    }
    mqtt_client.publish('evse/summary',JSON.stringify(status))
    console.log(`evse/summary: ${JSON.stringify(status, null, 2)}`);
    init_status();
}
async function run(){
    init_status();
    const mqtt_client = await connect_mqtt();
    await mqtt_client.subscribe('openevse/#');
    mqtt_client.on('message' , function(topic, message){
        let subtopic = topic.split('/')[1];
        message = message.toString();
        switch(subtopic){
            case 'limit':
                {
                    let obj = JSON.parse(message);
                    status.limit_type = obj.type;
                    status.limit_value = parseInt(obj.value);
                    status.limit_auto_release = obj.auto_release;
                }
                break;
            case 'override':
                {
                    let obj = JSON.parse(message);
                    status.override_state = obj.state;
                    if ( obj.charge_current && !isNaN(obj.charge_current)){
                        status.charge_current = parseFloat(obj.charge_current);
                    }
                    status.override_auto_release = obj.auto_release;
                }
                break;
            case 'temp':
                status[subtopic] = parseFloat(message) / 10;
                break;
            case 'local_time':
                status.local_time = new Date(message);
                break;
            case 'pilot':
            case 'vehicle':
            case 'manual_override':
            case 'freeram':
            case 'divertmode':
            case 'max_current':
                status[subtopic] = parseInt(message);
                break;
            case 'voltage':
            case 'grid_ie':
            case 'amp':
            case 'power':
                status[subtopic] = isNaN(message) ? message : parseFloat(message);
                break;
        }
    });
    setInterval(publish, 30000);
}
run().then(() => {
    console.log('Finished');
}).catch((err) => {
    console.error(err.toString());
});
