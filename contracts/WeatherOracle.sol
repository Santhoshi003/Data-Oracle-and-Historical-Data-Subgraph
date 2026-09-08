// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "./ChainlinkClient.sol";
import "@chainlink/contracts/src/v0.8/shared/interfaces/LinkTokenInterface.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract WeatherOracle is ChainlinkClient, Ownable {
    using Chainlink for Chainlink.Request;

    event WeatherRequested(bytes32 indexed requestId, string city, address indexed requester);
    event WeatherReported(
        bytes32 indexed requestId,
        string city,
        int256 temperature,
        string description,
        uint256 timestamp,
        address indexed requester
    );

    struct WeatherRequest {
        address requester;
        string city;
        bool fulfilled;
    }

    struct WeatherReport {
        string city;
        int256 temperature;
        string description;
        uint256 timestamp;
        address requester;
    }

    mapping(bytes32 => WeatherRequest) public pendingRequests;
    mapping(bytes32 => WeatherReport) public weatherReports;
    mapping(address => uint256) public requestNonces;

    address public chainlinkToken;
    address public oracle;
    bytes32 public jobId;
    uint256 public fee;

    constructor(address _link, address _oracle, bytes32 _jobId, uint256 _fee) {
        require(_link != address(0), "WeatherOracle: LINK token required");
        require(_oracle != address(0), "WeatherOracle: oracle required");
        require(_jobId != bytes32(0), "WeatherOracle: job ID required");
        require(_fee > 0, "WeatherOracle: fee required");
        setChainlinkToken(_link);
        setChainlinkOracle(_oracle);
        chainlinkToken = _link;
        oracle = _oracle;
        jobId = _jobId;
        fee = _fee;
    }

    function requestWeather(string memory city) public payable returns (bytes32 requestId) {
        require(bytes(city).length > 0, "WeatherOracle: city required");
        require(LinkTokenInterface(chainlinkToken).balanceOf(address(this)) >= fee, "WeatherOracle: insufficient LINK");

        requestNonces[msg.sender]++;

        Chainlink.Request memory request = buildChainlinkRequest(jobId, address(this), this.fulfill.selector);
        request.add("city", city);
        request.add("path", "temperature,description");

        requestId = sendChainlinkRequest(request, fee);
        pendingRequests[requestId] = WeatherRequest({
            requester: msg.sender,
            city: city,
            fulfilled: false
        });

        emit WeatherRequested(requestId, city, msg.sender);
    }

    function fulfill(bytes32 requestId, string memory weatherData) public recordChainlinkFulfillment(requestId) {
        WeatherRequest storage pending = pendingRequests[requestId];
        require(pending.requester != address(0), "WeatherOracle: unknown request");
        require(!pending.fulfilled, "WeatherOracle: already fulfilled");

        int256 temperature = _parseIntFromJson(weatherData, "temperature");
        string memory description = _parseStringFromJson(weatherData, "description");

        weatherReports[requestId] = WeatherReport({
            city: pending.city,
            temperature: temperature,
            description: description,
            timestamp: block.timestamp,
            requester: pending.requester
        });

        pending.fulfilled = true;
        emit WeatherReported(requestId, pending.city, temperature, description, block.timestamp, pending.requester);
    }

    function setChainlinkOracle(address _oracle) public onlyOwner {
        oracle = _oracle;
        setOracle(_oracle);
    }

    function setJobId(bytes32 _jobId) public onlyOwner {
        jobId = _jobId;
    }

    function setFee(uint256 _fee) public onlyOwner {
        fee = _fee;
    }

    function withdrawLink(address to, uint256 amount) external onlyOwner {
        require(LinkTokenInterface(chainlinkToken).transfer(to, amount), "WeatherOracle: LINK transfer failed");
    }

    function withdrawETH(address payable to, uint256 amount) external onlyOwner {
        require(address(this).balance >= amount, "WeatherOracle: insufficient ETH");
        to.transfer(amount);
    }

    receive() external payable {}

    fallback() external payable {}

    function _parseStringFromJson(string memory input, string memory key) internal pure returns (string memory) {
        bytes memory data = bytes(input);
        bytes memory needle = abi.encodePacked('"', key, '"');
        uint256 start = _indexOf(data, needle);
        require(start != type(uint256).max, "WeatherOracle: field missing");

        uint256 colon = _indexOf(data, abi.encodePacked(":"), start + needle.length);
        require(colon != type(uint256).max, "WeatherOracle: malformed JSON");

        uint256 quoteStart = _indexOf(data, abi.encodePacked('"'), colon + 1);
        require(quoteStart != type(uint256).max, "WeatherOracle: string value missing");

        uint256 quoteEnd = _indexOf(data, abi.encodePacked('"'), quoteStart + 1);
        require(quoteEnd != type(uint256).max, "WeatherOracle: string value unterminated");

        return string(_substring(data, quoteStart + 1, quoteEnd));
    }

    function _parseIntFromJson(string memory input, string memory key) internal pure returns (int256) {
        bytes memory data = bytes(input);
        bytes memory needle = abi.encodePacked('"', key, '"');
        uint256 start = _indexOf(data, needle);
        require(start != type(uint256).max, "WeatherOracle: field missing");

        uint256 colon = _indexOf(data, abi.encodePacked(":"), start + needle.length);
        require(colon != type(uint256).max, "WeatherOracle: malformed JSON");

        uint256 i = colon + 1;
        while (i < data.length && _isWhitespace(data[i])) {
            i++;
        }

        bool negative = false;
        if (i < data.length && data[i] == "-") {
            negative = true;
            i++;
        }

        require(i < data.length && _isDigit(data[i]), "WeatherOracle: invalid integer");
        int256 value = 0;
        while (i < data.length && _isDigit(data[i])) {
            value = value * 10 + int256(uint256(uint8(data[i])) - 48);
            i++;
        }

        return negative ? -value : value;
    }

    function _indexOf(bytes memory haystack, bytes memory needle) internal pure returns (uint256) {
        return _indexOf(haystack, needle, 0);
    }

    function _indexOf(bytes memory haystack, bytes memory needle, uint256 from) internal pure returns (uint256) {
        if (needle.length == 0 || haystack.length < needle.length) {
            return type(uint256).max;
        }

        for (uint256 i = from; i <= haystack.length - needle.length; i++) {
            bool matchFound = true;
            for (uint256 j = 0; j < needle.length; j++) {
                if (haystack[i + j] != needle[j]) {
                    matchFound = false;
                    break;
                }
            }
            if (matchFound) {
                return i;
            }
        }
        return type(uint256).max;
    }

    function _substring(bytes memory input, uint256 start, uint256 end) internal pure returns (bytes memory) {
        bytes memory result = new bytes(end - start);
        for (uint256 i = start; i < end; i++) {
            result[i - start] = input[i];
        }
        return result;
    }

    function _isWhitespace(bytes1 char) internal pure returns (bool) {
        return char == 0x20 || char == 0x09 || char == 0x0a || char == 0x0d;
    }

    function _isDigit(bytes1 char) internal pure returns (bool) {
        return char >= 0x30 && char <= 0x39;
    }
}
