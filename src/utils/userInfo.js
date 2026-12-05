import {ref} from "vue";
import {DOMAIN} from '/src/api/BaseURL.js'

import {cMessage} from "/src/utils/message.js";
import axios from "axios";
import {getUserTokenV2} from "./getUserToken.js";

let userInfo = ref({uid: 0, userName: "未登录",avatar:'', akUid: "0", status: -100, token: void 0}); //用户信息(用户名，用户id，用户状态)


async function getUserInfo(page,errorMessage=false) {

    const USER_TOKEN = encodeURIComponent(getUserTokenV2())
    let info = {uid: 0, userName: "未登录", akUid: "0",avatar:'', status: -100, token: void 0}

    await axios.get(`${DOMAIN}dev/developer/info?token=${USER_TOKEN}&page=${page}`).then(response=>{
        if (response.data.code === 200) {
            info = response.data.data
            userInfo.value = info
        } else {
            userInfo.value = info
            if(errorMessage){
                cMessage('未登录','error')
            }
        }
    }).catch((error) => {
        userInfo.value = info
        cMessage(error.message)
    })



    return info
}

export {getUserInfo, userInfo}
