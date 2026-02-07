const TelegramApi = require('node-telegram-bot-api');
const request = require('request');

console.log('Bot telegram starting');

const token = 'token';

const bot = new TelegramApi(token, {
    polling: {
        interval: 1000,
        autoStart: true
    }
});

bot.on("polling_error", err => console.log(err.data.error.message));

choreg = [];
chorg = [];
chospec = [];
chodoc = [];
allchatid = [];
arr = [];
usarr = [] // 0: reg; 1: org; 2: spec; 3: doc; 5: count ticket;
usregarr = []
usmap = new Map(usarr);
usregmap = new Map(usregarr);

bot.setMyCommands([
    { command: '/start', description: 'Начать подписку' },
    { command: '/stop', description: 'Остановить подписку'},
    { command: '/help', description: 'Help info' }
])

function getJsonData(url) {
    return new Promise((resolve, reject) => {
        request(url, { json: true }, (error, response, body) => {
            if (error) {
                console.error('Ошибка при выполнении запроса:', error);
                return reject(error);
            }
            resolve(body);
            return resolve;
        });
    });
}

async function checkTicket() {
    console.log(usmap, usmap.size);
    for (i = 0; i < usmap.size; i++) {
        arrd = usmap.get(allchatid[i]);
        doctors = await getJsonData(`https://gorzdrav.spb.ru/_api/api/v2/schedule/lpu/${arrd[1]}/speciality/${arrd[2]}/doctors`);
        console.log(doctors);
        for (j = 0; j < doctors.result.length; j++) {
            if ((arrd[3] == doctors['result'][j]['id']) && doctors['result'][j]['freeTicketCount'] != arrd[4]) {
                bot.sendMessage(allchatid[i], `У вашего врача ${doctors['result'][j]['name']}, есть свободные номерки в количестве ${doctors['result'][j]['freeParticipantCount']}`)
                arrd[4] = doctors['result'][j]['freeTicketCount']
            }
        }
    }
    return;
}

setInterval(checkTicket, 600000);

bot.on('message', async function getmsg(msg) {
    const text = msg.text;
    const chatid = msg.chat.id;
    console.log(msg);
    switch (text) {
        case '/stop':
        case 'stop':
            bot.sendMessage(chatid, 'Вы отписались от врача.');
            usmap.delete(String(chatid));
            break;
        case '/start':
            reg = [];
            reg = await getJsonData('https://gorzdrav.spb.ru/_api/api/v2/shared/districts');
            choreg = [];
            usmap.delete(String(chatid))
            for (let i = 0; i < reg.result.length; i++) {
                choreg.push([{ text: String(reg['result'][i]['name']), callback_data: String(reg['result'][i]['id']) }]);
            }
            bot.sendMessage(chatid, 'Выбери регион с интересующими поликлиниками.', {
                reply_markup: {
                    resize_keyboard: true,
                    one_time_keyboard: true, inline_keyboard: choreg
                }
            });
            break;
        case 'help':
        case '/help':
            bot.sendMessage(chatid, 'Привет, данный бот предназначен для оповещения о свободных записях ко врачам.');
            break;
    }
});


bot.on('callback_query', async function onCallbackData(callbackQuery) {
    console.log(callbackQuery);
    const msg = callbackQuery.message;
    const chatid = callbackQuery.from.id;
    const data = callbackQuery.data;
    switch (msg.text) {
        case 'Выбери регион с интересующими поликлиниками.':
            bot.deleteMessage(chatid, msg.message_id);
            org = await getJsonData(`https://gorzdrav.spb.ru/_api/api/v2/shared/district/${data}/lpus`);
            chorg = [];
            usregmap.set(String(chatid), [data])
            for (i = 0; i < org.result.length; i++) {
                chorg.push([{ text: String(org['result'][i]['lpuShortName'])/*+String(org['result'][i]['address'])*/, callback_data: String(org['result'][i]['id']) }]);
            }
            bot.sendMessage(chatid, 'Выбери нужную организацию.', {
                reply_markup: {
                    one_time_keyboard: true, inline_keyboard: chorg
                }
            })
            break;
        case 'Выбери нужную организацию.':
            bot.deleteMessage(chatid, msg.message_id);
            spec = await getJsonData(`https://gorzdrav.spb.ru/_api/api/v2/schedule/lpu/${data}/specialties`);
            chospec = []
            arr = usregmap.get(String(chatid));
            arr.push(data);
            usregmap.set(String(chatid), arr);
            for (i = 0; i < spec.result.length; i++) {
                chospec.push([{ text: String(spec['result'][i]['name']), callback_data: String(spec['result'][i]['id']) }]);
            }
            bot.sendMessage(chatid, 'Выбери нужную специализацию врачей.', {
                reply_markup: {
                    one_time_keyboard: true, inline_keyboard: chospec
                }
            })
            break;
        case 'Выбери нужную специализацию врачей.':
            bot.deleteMessage(chatid, msg.message_id);
            arr = usregmap.get(String(chatid));
            arr.push(data);
            usregmap.set(String(chatid), arr);
            console.log(arr[2])
            doc = await getJsonData(`https://gorzdrav.spb.ru/_api/api/v2/schedule/lpu/${arr[1]}/speciality/${data}/doctors`);
            chodoc = [];
            for (i = 0; i < doc.result.length; i++) {
                chodoc.push([{ text: String(doc['result'][i]['name']), callback_data: String(doc['result'][i]['id']) }]);
            }
            bot.sendMessage(chatid, 'Выбери врача.', {
                reply_markup: {
                    one_time_keyboard: true, inline_keyboard: chodoc
                }
            })
            break;
        case 'Выбери врача.':
            arr = usregmap.get(String(chatid));
            arr.push(data);
            bot.deleteMessage(chatid, msg.message_id);
            doct = await getJsonData(`https://gorzdrav.spb.ru/_api/api/v2/schedule/lpu/${arr[1]}/speciality/${arr[2]}/doctors`);
            allchatid.push(String(chatid));
            for (j = 0; j < doct.result.length; j++) {
                if (arr[3] == doct['result'][j]['id']) {
                    arr.push(doct['result'][j]['freeTicketCount'])
                    usmap.set(String(chatid), arr);
                    console.log(arr);
                    if(doct['result'][j]['freeParticipantCount'] > 0){
                        bot.sendMessage(chatid, `У вашего врача ${doct['result'][j]['name']}, есть свободные номерки в количестве ${doct['result'][j]['freeParticipantCount']}`)
                    }else{
                        bot.sendMessage(chatid, `У вашего врача ${doct['result'][j]['name']}, нет свободных номерков, но мы вам обязательно сообщим когда они появятся!`)
                    }   
                }
            }
            break;
        }
    }
);
