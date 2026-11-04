// * 서버의 가입 입력 규칙과 동일하게 검사하며 비밀번호 원문은 변경하지 않는다.
export function registrationError(email, password, confirmation) {
  if (!email || !password) return '이메일과 비밀번호를 모두 입력해 주세요.'
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return '이메일 형식을 확인해 주세요. 앞뒤 공백 없이 name@example.com 형식으로 입력해 주세요.'
  if (!password.trim()) return '비밀번호는 공백만으로 입력할 수 없습니다.'
  if (password !== confirmation) return '비밀번호 확인이 일치하지 않습니다.'
  return ''
}
