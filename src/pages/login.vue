<script setup>
import {onMounted, ref} from "vue";
import devApi from '/src/api/arknights/admin'
import {cMessage} from '/src/custom/message.js'
import {NInput, NButton, NCard} from 'naive-ui'

let developerName = ref('')
let verificationCode = ref('')


/**
 * 登录
 * 成功后保存 token 并整页跳转到 /store/pack，确保重新加载后能正确获取 token 和用户信息
 */
function login() {
  devApi.login({developer: developerName.value, verificationCode: verificationCode.value}).then(response => {
    response = response.data
    localStorage.setItem("USER_TOKEN", response.token)
    window.location.href = '/store/pack'
  })
}

/**
 * 发送验证码邮件
 */
function sendMail() {
  devApi.sendMail({developer: developerName.value}).then(response => {
    cMessage('验证码已发送')
  })
}

onMounted(() => {

})

</script>
<template>

  <div class="login-page">
    <n-card class="login-card" :style="{width: '480px'}">
      <template #header>
        <div class="login-card-title">
          后台管理登录
        </div>
      </template>

      <div class="login-card-body">
        <div class="login-form-row">
          <label class="form-label">开发者邮箱</label>
          <n-input v-model:value="developerName" size="large" placeholder="请输入开发者邮箱" clearable></n-input>
        </div>

        <div class="login-form-row">
          <label class="form-label">验证码</label>
          <div class="code-row">
            <n-input
                v-model:value="verificationCode"
                size="large"
                class="code-input"
                placeholder="请输入验证码"
                clearable
            ></n-input>
            <n-button type="primary" secondary size="large" class="code-btn" @click="sendMail">获取验证码</n-button>
          </div>
        </div>

        <n-button type="primary" size="large" class="login-btn" @click="login">登 录</n-button>
      </div>
    </n-card>
  </div>

</template>


<style scoped lang="scss">

.login-page {
  display: flex;
  justify-content: center;
  padding-top: 60px;
}

/* 登录卡片 */
.login-card {
  border-radius: 8px;
  box-shadow: 0 2px 16px rgba(0, 0, 0, 0.08);
}

.login-card-title {
  font-size: 20px;
  font-weight: 700;
  text-align: center;
  padding: 8px 0 0;
  color: rgb(var(--v-theme-on-surface));
}

.login-card-body {
  padding-top: 4px;
}

/* 表单行 */
.login-form-row {
  margin-bottom: 20px;

  .form-label {
    display: block;
    font-size: 14px;
    font-weight: 600;
    color: rgb(var(--v-theme-on-surface));
    margin-bottom: 8px;
  }
}

/* 验证码行 */
.code-row {
  display: flex;
  gap: 12px;

  .code-input {
    width: 180px;
    flex-shrink: 0;
  }

  .code-btn {
    flex-shrink: 0;
    height: 40px;
  }
}

/* 登录按钮 */
.login-btn {
  margin-top: 8px;
  width: 100%;
  height: 44px;
  font-size: 16px;
  letter-spacing: 2px;
}
</style>
