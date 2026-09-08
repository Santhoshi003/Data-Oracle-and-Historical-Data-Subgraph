import { gql, useQuery } from '@apollo/client';

const GET_WEATHER_REPORTS = gql`
  query GetWeatherReports {
    weatherReports(orderBy: timestamp, orderDirection: desc, first: 20) {
      id
      city
      temperature
      description
      timestamp
      requester
    }
  }
`;

function WeatherReportsList({ client }) {
  const { loading, error, data } = useQuery(GET_WEATHER_REPORTS, {
    client,
    pollInterval: 5000,
    fetchPolicy: 'network-only'
  });

  if (loading) return <p>Loading reports...</p>;
  if (error) return <p>Error loading reports: {error.message}</p>;

  return (
    <div className="weather-reports">
      <h2>Historical Weather Reports</h2>
      {data.weatherReports.length === 0 ? (
        <p>No reports found yet.</p>
      ) : (
        <ul>
          {data.weatherReports.map((report) => (
            <li key={report.id}>
              <div><strong>{report.city}</strong> ({new Date(report.timestamp * 1000).toLocaleString()})</div>
              <div>Temp: {report.temperature}°</div>
              <div>{report.description}</div>
              <div>Requester: {report.requester}</div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default WeatherReportsList;
