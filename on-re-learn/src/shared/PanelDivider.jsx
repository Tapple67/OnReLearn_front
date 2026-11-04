import { useRef } from 'react'

export default function PanelDivider({ side }) {
  const drag = useRef(null)
  function resize(node, percentage) {
    const left = Number.parseFloat(node.style.getPropertyValue('--left-col')) || 33
    const middle = Number.parseFloat(node.style.getPropertyValue('--mid-col')) || 34
    const nextLeft = side === 'left' ? Math.max(20, Math.min(80 - middle, percentage)) : left
    const nextMiddle = side === 'right' ? Math.max(20, Math.min(80 - left, percentage - left)) : middle
    node.style.setProperty('--left-col', `${nextLeft}fr`)
    node.style.setProperty('--mid-col', `${nextMiddle}fr`)
    node.style.setProperty('--right-col', `${100 - nextLeft - nextMiddle}fr`)
  }
  return <button type="button" className="legacy-panel-divider" aria-label={side === 'left' ? '왼쪽 패널 크기 조절' : '가운데 패널 크기 조절'}
    onPointerDown={(event) => { drag.current = event.currentTarget.parentElement.getBoundingClientRect(); event.currentTarget.setPointerCapture(event.pointerId) }}
    onPointerMove={(event) => { if (drag.current) resize(event.currentTarget.parentElement, (event.clientX - drag.current.left) / drag.current.width * 100) }}
    onPointerUp={() => { drag.current = null }} onPointerCancel={() => { drag.current = null }}
    onKeyDown={(event) => { if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return; event.preventDefault(); const node = event.currentTarget.parentElement;
      const left = Number.parseFloat(node.style.getPropertyValue('--left-col')) || 33
      const middle = Number.parseFloat(node.style.getPropertyValue('--mid-col')) || 34
      resize(node, (side === 'left' ? left : left + middle) + (event.key === 'ArrowRight' ? 2 : -2)) }} />
}
