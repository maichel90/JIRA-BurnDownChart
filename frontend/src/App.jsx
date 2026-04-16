import { useState } from 'react';

export default function App() {
  const [selectedProject, setSelectedProject] = useState(null);

  return (
    <div className="app">
      <h1>Sprint Burndown Chart</h1>
      <p className="empty">Components loading soon...</p>
    </div>
  );
}
