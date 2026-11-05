// * 항목이 창을 여는 메뉴만 closeOnSelect를 쓴다. 자료 메뉴처럼 메뉴 안에서 폼과 상태를 보여 주는 곳은 열어 둔다.
export default function ActionsMenu({ label, closeOnSelect = false, children }) {
  function placeMenu(event) {
    const details = event.currentTarget
    if (!details.open) return
    const menu = details.querySelector(':scope > .workspace-menu-items')
    const trigger = details.querySelector('summary').getBoundingClientRect()
    const panel = details.closest('.workspace-panel')?.getBoundingClientRect()
    // * 스크롤 패널 안에서도 마지막 자료의 메뉴가 잘리지 않도록 여유 공간 쪽으로 연다.
    const below = Math.min(window.innerHeight, panel?.bottom ?? window.innerHeight) - trigger.bottom - 8
    const above = trigger.top - Math.max(0, panel?.top ?? 0) - 8
    const upwards = below < Math.min(menu.scrollHeight, 360) && above > below
    menu.style.top = upwards ? 'auto' : 'calc(100% + 4px)'
    menu.style.bottom = upwards ? 'calc(100% + 4px)' : 'auto'
    menu.style.maxHeight = `${Math.max(40, upwards ? above : below)}px`
  }
  return <details className="workspace-menu" onToggle={placeMenu}><summary aria-label={label}>⋮</summary>
    <div className="workspace-menu-items" onClick={closeOnSelect ? (event) => {
      if (event.target.closest('button, a')) event.currentTarget.closest('details').open = false
    } : undefined}>{children}</div></details>
}
