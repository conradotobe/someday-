// Someday is mainnet-first. The original Onyx demo remains available at
// ?network=onyx so existing testnet capsule links keep working.
(() => {
  const requested = new URLSearchParams(window.location.search).get("network");
  const local = ["localhost", "127.0.0.1"].includes(window.location.hostname);
  const network = requested === "onyx" || requested === "mainnet"
    ? requested
    : (local ? "onyx" : "mainnet");
  const common = {
    realmPath: "gno.land/r/g15mhhh6zg05lnarruds46u690mpgjfxad0nlzah/someday",
    gasFee: "100000ugnot",
    gasWanted: 20000000,
  };
  const networks = {
    mainnet: {
      ...common,
      network: "mainnet",
      networkName: "Gno.land mainnet",
      chainId: "gnoland-1",
      rpcUrl: "https://rpc.gno.land:443",
      gnowebUrl: "https://gno.land",
    },
    onyx: {
      ...common,
      network: "onyx",
      networkName: "Onyx testnet",
      chainId: "onyx-1",
      rpcUrl: "https://rpc.onyx.testnets.gno.land:443",
      gnowebUrl: "https://onyx.testnets.gno.land",
    },
  };
  window.SOMEDAY_CONFIG = networks[network];
})();