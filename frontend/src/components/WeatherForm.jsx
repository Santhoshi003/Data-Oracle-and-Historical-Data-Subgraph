import { useState } from 'react';

function WeatherForm({ contract, account }) {
  const [city, setCity] = useState('');
  const [status, setStatus] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!city.trim()) {
      setStatus('Please enter a city.');
      return;
    }

    try {
      setStatus('Sending request...');
      const tx = await contract.requestWeather(city.trim());
      setStatus(`Transaction submitted: ${tx.hash}. Waiting for confirmation...`);
      await tx.wait();
      setStatus('Weather request sent successfully. Please check the subgraph for indexed results.');
      setCity('');
    } catch (error) {
      console.error(error);
      setStatus(error?.shortMessage || error?.reason || error.message || 'Request failed.');
    }
  };

  return (
    <div className="weather-form">
      <h2>Request Weather</h2>
      <form onSubmit={handleSubmit}>
        <label htmlFor="city">City</label>
        <input
          id="city"
          value={city}
          onChange={(e) => setCity(e.target.value)}
          placeholder="e.g. London"
        />
        <button type="submit">Request Weather</button>
      </form>
      {status && <p className="status">{status}</p>}
    </div>
  );
}

export default WeatherForm;
