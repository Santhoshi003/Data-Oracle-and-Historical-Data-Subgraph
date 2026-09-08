import { useEffect, useState } from 'react';
import { ethers } from 'ethers';
import { ApolloClient, InMemoryCache } from '@apollo/client';
import WeatherForm from './components/WeatherForm';
import WeatherReportsList from './components/WeatherReportsList';
import WeatherOracleABI from './contracts/WeatherOracle.json';

const contractAddress = import.meta.env.VITE_WEATHER_ORACLE_ADDRESS || '0x0000000000000000000000000000000000000000';
const subgraphUrl = import.meta.env.VITE_SUBGRAPH_URL || 'https://api.thegraph.com/subgraphs/name/yourusername/weather-oracle';

const client = new ApolloClient({
  uri: subgraphUrl,
  cache: new InMemoryCache()
});

function App() {
  const [provider, setProvider] = useState(null);
  const [signer, setSigner] = useState(null);
  const [contract, setContract] = useState(null);
  const [account, setAccount] = useState('');
  const [network, setNetwork] = useState('');
  const [balance, setBalance] = useState('');

  const connectAccount = async (providerInstance, address) => {
    const signerInstance = await providerInstance.getSigner(address);
    const contractInstance = new ethers.Contract(contractAddress, WeatherOracleABI.abi, signerInstance);
    const networkData = await providerInstance.getNetwork();
    const balanceData = await providerInstance.getBalance(address);
    setAccount(address);
    setSigner(signerInstance);
    setContract(contractInstance);
    setNetwork(networkData.name === 'unknown' ? `Chain ${networkData.chainId}` : networkData.name);
    setBalance(ethers.formatEther(balanceData));
  };

  useEffect(() => {
    if (window.ethereum) {
      const providerInstance = new ethers.BrowserProvider(window.ethereum);
      setProvider(providerInstance);
      providerInstance.send('eth_accounts', []).then(async (accounts) => {
        if (accounts.length > 0) {
          await connectAccount(providerInstance, accounts[0]);
        }
      });
    }
  }, []);

  const connectWallet = async () => {
    if (!provider) {
      alert('Please install MetaMask or another Ethereum wallet.');
      return;
    }
    const accounts = await provider.send('eth_requestAccounts', []);
    if (accounts.length > 0) {
      await connectAccount(provider, accounts[0]);
    }
  };

  return (
    <div className="app-shell">
      <header>
        <h1>Decentralized Weather Oracle</h1>
        <p>Connect your wallet, request weather data, and view indexed history from The Graph.</p>
      </header>

      <section className="wallet-panel">
        {account ? (
          <div>
            <p><strong>Connected:</strong> {account}</p>
            <p><strong>Network:</strong> {network}</p>
            <p><strong>Balance:</strong> {Number(balance).toFixed(4)} ETH</p>
          </div>
        ) : (
          <button onClick={connectWallet}>Connect Wallet</button>
        )}
      </section>

      {contract && account && <WeatherForm contract={contract} account={account} />}
      <WeatherReportsList client={client} />
    </div>
  );
}

export default App;
