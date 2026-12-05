import request from './request.js'

const API_NAME = '/admin'

export default {

    getPackList() {
        return request({
            url: `/dev/store/pack`,
            method: 'get'
        })
    },

    getPackDataById(id) {
        return request({
            url: `${API_NAME}/store/pack?id=${id}`,
            method: 'get'
        })
    },

    updatePack(data) {
        return request({
            url: `${API_NAME}/store/pack/update`,
            method: 'post',
            data: data
        })
    },


    getItemList() {
        return request({
            url: `/store/pack/item/list`,
            method: 'get'
        })
    },

    saveOrUpdateItem(data) {
        return request({
            url: `${API_NAME}/item/update`,
            method: 'post',
            data: data
        })
    },

    deleteItem(id) {
        return request({
            url: `${API_NAME}/item/delete?id=${id}`,
            method: 'get'
        })
    },

    deletePackInfoById(id){
        return request({
            url: `/admin/store/pack/delete?id=${id}`,
            method: 'get'
        })
    },


}