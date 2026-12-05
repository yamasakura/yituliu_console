import request from './request.js'
const api_name = '/admin'

let token = localStorage.getItem('token')
token = encodeURIComponent(token)

export default {
  getItemValue() {
    return request({
      url: `item/value`,
      method: 'get'
    })
  },

  getStageMap() {
    return request({
      url: `/stage/detail`,
      method: 'get'
    })
  },

  getStageMenu() {
    return request({
      url: `/stage/zone`,
      method: 'get'
    })
  },

  updateActStore(data) {
    return request({
      url: `${api_name}/store/act/update`,
      method: 'post',
      data: data
    })
  },

  getActStoreHistory() {
    return request({
      url: `store/act/history`,
      method: 'get'
    })
  },

  updateStageList(data) {
   
    return request({
      url: `${api_name}/stage/update`,
      method: 'post',
      data: data
    })
  },


  getStageResultT3(expCoefficient) {
    return request({
      url: `${api_name}/stage/t3?expCoefficient=${expCoefficient}`,
      method: 'get'
    })
  }
}
