import './BoardSelector.css';

export default function BoardSelector({ boards, loading, selected, onSelect }) {
  return (
    <div className="board-selector">
      <label htmlFor="board-select">Board:</label>
      <select
        id="board-select"
        value={selected || ''}
        onChange={(e) => onSelect(e.target.value ? Number(e.target.value) : null)}
        disabled={loading || !boards.length}
      >
        <option value="">-- select a board --</option>
        {boards.map((b) => (
          <option key={b.id} value={b.id}>
            {b.name} ({b.type})
          </option>
        ))}
      </select>
    </div>
  );
}
