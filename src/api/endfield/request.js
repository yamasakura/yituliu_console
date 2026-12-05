/**
 * 终末地后端专用 axios 实例
 */
import axios from 'axios'
import {cMessage} from '/src/custom/message.js'
import {ENDFIELD_DOMAIN} from "/src/api/BaseURL.js";
import {getUserTokenV2} from "../../utils/getUserToken.js";

const service = axios.create({
    baseURL: ENDFIELD_DOMAIN,
    timeout: 150000,
});

service.interceptors.request.use(
    (config) => {
        config.headers["Authorization"] = getUserTokenV2();
        return config;
    },
    (err) => {
        return Promise.reject(err);
    }
);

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
