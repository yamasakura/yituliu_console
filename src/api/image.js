import request from '/src/api/arknights/request'
import {DOMAIN} from "/src/api/BaseURL.js";

export default {
    uploadImage(data) {
        return request({
            url: `${DOMAIN}admin/upload/image`,
            method: 'post',
            data:data
        })
    },
}