import request from './request.js'

let token = localStorage.getItem('token')
token = encodeURIComponent(token)

export default {

    login(data) {
        return request({
            url: `/dev/login`,
            method: 'post',
            data: data
        })
    },


    sendMail(data) {
        return request({
            url: `/dev/email/verificationCode`,
            method: 'post',
            data: data
        })
    },
}
