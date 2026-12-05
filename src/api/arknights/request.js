import axios from 'axios'
import {cMessage} from '/src/custom/message.js'
import {ARKNIGHTS_DOMAIN} from "/src/api/BaseURL.js";
import {getUserTokenV2} from "../../utils/getUserToken.js";


// 创建axios实例（明日方舟后端）
const service = axios.create({
    baseURL: ARKNIGHTS_DOMAIN,
    timeout: 150000, // 请求超时时间
});

// http request 拦截器
service.interceptors.request.use(
    (config) => {
        config.headers["Authorization"] = getUserTokenV2();
        // token 先不处理，后续使用时在完善
        return config;
    },
    (err) => {
        return Promise.reject(err);
    }
);
// http response 拦截器
service.interceptors.response.use(
    (response) => {
        if (response.data.code !== 200) {
            cMessage(response.data.msg, "error")
            return Promise.reject(response.data);
        } else {
            return response.data;
        }
    },
    (error) => {
        return Promise.reject(error.response);
    }
);
export default service;
