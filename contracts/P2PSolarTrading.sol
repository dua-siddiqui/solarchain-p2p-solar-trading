// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title P2PSolarTrading
 * @notice A simple peer-to-peer solar energy trading contract.
 *
 * Idea:
 *   People with solar panels (prosumers) have extra units of electricity.
 *   Instead of selling it cheap to the utility company, they list it here.
 *   Neighbours buy those units directly, and payment goes straight to the
 *   seller. The blockchain keeps the record, so nobody can change it later.
 *
 * Units:
 *   - energy is counted in whole kWh
 *   - price is in wei per kWh (1 ether = 10^18 wei)
 */
contract P2PSolarTrading {
    // ------------------------------------------------------------------
    // Data structures
    // ------------------------------------------------------------------

    struct Prosumer {
        string name;
        string location;
        bool registered;
        uint256 unitsSold;
        uint256 unitsBought;
    }

    struct Offer {
        uint256 id;
        address payable seller;
        uint256 unitsAvailable; // kWh still for sale
        uint256 pricePerUnit; // wei per kWh
        uint256 createdAt;
        bool active;
    }

    struct Trade {
        uint256 id;
        uint256 offerId;
        address seller;
        address buyer;
        uint256 units;
        uint256 totalPrice;
        uint256 timestamp;
    }

    // ------------------------------------------------------------------
    // Storage
    // ------------------------------------------------------------------

    address public admin;

    uint256 public offerCount;
    uint256 public tradeCount;
    uint256 public totalEnergyTraded; // kWh
    uint256 public totalValueTraded; // wei

    mapping(uint256 => Offer) public offers;
    mapping(uint256 => Trade) public trades;
    mapping(address => Prosumer) public prosumers;

    // keeps the trade ids of every user, so the frontend can show history
    mapping(address => uint256[]) private userTrades;

    // ------------------------------------------------------------------
    // Events (the frontend listens to these)
    // ------------------------------------------------------------------

    event ProsumerRegistered(address indexed user, string name, string location);
    event OfferCreated(uint256 indexed offerId, address indexed seller, uint256 units, uint256 pricePerUnit);
    event OfferCancelled(uint256 indexed offerId, address indexed seller);
    event EnergyPurchased(
        uint256 indexed tradeId,
        uint256 indexed offerId,
        address indexed buyer,
        address seller,
        uint256 units,
        uint256 totalPrice
    );

    // ------------------------------------------------------------------
    // Modifiers
    // ------------------------------------------------------------------

    modifier onlyRegistered() {
        require(prosumers[msg.sender].registered, "Register first");
        _;
    }

    // ------------------------------------------------------------------
    // Constructor
    // ------------------------------------------------------------------

    constructor() {
        admin = msg.sender;
    }

    // ------------------------------------------------------------------
    // 1. Registration
    // ------------------------------------------------------------------

    /// @notice Register once with a name and an area/grid name.
    function registerProsumer(string calldata _name, string calldata _location) external {
        require(!prosumers[msg.sender].registered, "Already registered");
        require(bytes(_name).length > 0, "Name required");

        prosumers[msg.sender] = Prosumer({
            name: _name,
            location: _location,
            registered: true,
            unitsSold: 0,
            unitsBought: 0
        });

        emit ProsumerRegistered(msg.sender, _name, _location);
    }

    function isRegistered(address _user) external view returns (bool) {
        return prosumers[_user].registered;
    }

    // ------------------------------------------------------------------
    // 2. Selling: create and cancel offers
    // ------------------------------------------------------------------

    /// @notice List extra solar units for sale.
    /// @param _units kWh you want to sell
    /// @param _pricePerUnit price of one kWh in wei
    function createOffer(uint256 _units, uint256 _pricePerUnit) external onlyRegistered returns (uint256) {
        require(_units > 0, "Units must be > 0");
        require(_pricePerUnit > 0, "Price must be > 0");

        offerCount++;
        offers[offerCount] = Offer({
            id: offerCount,
            seller: payable(msg.sender),
            unitsAvailable: _units,
            pricePerUnit: _pricePerUnit,
            createdAt: block.timestamp,
            active: true
        });

        emit OfferCreated(offerCount, msg.sender, _units, _pricePerUnit);
        return offerCount;
    }

    /// @notice Take your own offer off the market.
    function cancelOffer(uint256 _offerId) external {
        Offer storage o = offers[_offerId];
        require(o.id != 0, "Offer not found");
        require(o.seller == msg.sender, "Not your offer");
        require(o.active, "Offer not active");

        o.active = false;
        emit OfferCancelled(_offerId, msg.sender);
    }

    // ------------------------------------------------------------------
    // 3. Buying
    // ------------------------------------------------------------------

    /// @notice Buy some or all units from an offer. Extra ether is refunded.
    function buyEnergy(uint256 _offerId, uint256 _units) external payable onlyRegistered {
        Offer storage o = offers[_offerId];

        require(o.id != 0, "Offer not found");
        require(o.active, "Offer not active");
        require(o.seller != msg.sender, "Cannot buy your own energy");
        require(_units > 0, "Units must be > 0");
        require(_units <= o.unitsAvailable, "Not enough units in this offer");

        uint256 totalPrice = _units * o.pricePerUnit;
        require(msg.value >= totalPrice, "Not enough ether sent");

        // ---- effects (state is updated before any transfer) ----
        o.unitsAvailable -= _units;
        if (o.unitsAvailable == 0) {
            o.active = false;
        }

        tradeCount++;
        trades[tradeCount] = Trade({
            id: tradeCount,
            offerId: _offerId,
            seller: o.seller,
            buyer: msg.sender,
            units: _units,
            totalPrice: totalPrice,
            timestamp: block.timestamp
        });

        userTrades[msg.sender].push(tradeCount);
        userTrades[o.seller].push(tradeCount);

        prosumers[msg.sender].unitsBought += _units;
        prosumers[o.seller].unitsSold += _units;

        totalEnergyTraded += _units;
        totalValueTraded += totalPrice;

        // ---- interactions ----
        (bool paid, ) = o.seller.call{value: totalPrice}("");
        require(paid, "Payment to seller failed");

        if (msg.value > totalPrice) {
            (bool refunded, ) = payable(msg.sender).call{value: msg.value - totalPrice}("");
            require(refunded, "Refund failed");
        }

        emit EnergyPurchased(tradeCount, _offerId, msg.sender, o.seller, _units, totalPrice);
    }

    // ------------------------------------------------------------------
    // 4. Read functions used by the frontend
    // ------------------------------------------------------------------

    /// @notice All offers that are still open for buying.
    function getActiveOffers() external view returns (Offer[] memory) {
        uint256 activeCount;
        for (uint256 i = 1; i <= offerCount; i++) {
            if (offers[i].active) {
                activeCount++;
            }
        }

        Offer[] memory list = new Offer[](activeCount);
        uint256 j;
        for (uint256 i = 1; i <= offerCount; i++) {
            if (offers[i].active) {
                list[j] = offers[i];
                j++;
            }
        }
        return list;
    }

    /// @notice Every trade of one user (as buyer or as seller).
    function getMyTrades(address _user) external view returns (Trade[] memory) {
        uint256[] memory ids = userTrades[_user];
        Trade[] memory list = new Trade[](ids.length);
        for (uint256 i = 0; i < ids.length; i++) {
            list[i] = trades[ids[i]];
        }
        return list;
    }

    /// @notice Last `_count` trades on the whole platform (newest first).
    function getRecentTrades(uint256 _count) external view returns (Trade[] memory) {
        uint256 n = _count;
        if (n > tradeCount) {
            n = tradeCount;
        }

        Trade[] memory list = new Trade[](n);
        for (uint256 i = 0; i < n; i++) {
            list[i] = trades[tradeCount - i];
        }
        return list;
    }

    /// @notice Simple numbers for the dashboard.
    function getStats()
        external
        view
        returns (uint256 _offers, uint256 _trades, uint256 _energy, uint256 _value)
    {
        return (offerCount, tradeCount, totalEnergyTraded, totalValueTraded);
    }
}
