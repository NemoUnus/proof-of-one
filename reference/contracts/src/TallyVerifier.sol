// SPDX-License-Identifier: GPL-3.0
/*
    Copyright 2021 0KIMS association.

    This file is generated with [snarkJS](https://github.com/iden3/snarkjs).

    snarkJS is a free software: you can redistribute it and/or modify it
    under the terms of the GNU General Public License as published by
    the Free Software Foundation, either version 3 of the License, or
    (at your option) any later version.

    snarkJS is distributed in the hope that it will be useful, but WITHOUT
    ANY WARRANTY; without even the implied warranty of MERCHANTABILITY
    or FITNESS FOR A PARTICULAR PURPOSE. See the GNU General Public
    License for more details.

    You should have received a copy of the GNU General Public License
    along with snarkJS. If not, see <https://www.gnu.org/licenses/>.
*/

pragma solidity >=0.7.0 <0.9.0;

contract TallyVerifier {
    // Scalar field size
    uint256 constant r    = 21888242871839275222246405745257275088548364400416034343698204186575808495617;
    // Base field size
    uint256 constant q   = 21888242871839275222246405745257275088696311157297823662689037894645226208583;

    // Verification Key data
    uint256 constant alphax  = 4624306765323686826377504231064965123678725506563720180688187750933438851849;
    uint256 constant alphay  = 6748919341650431433957267578454275903872459687141876925623463888858733357812;
    uint256 constant betax1  = 10547677195709930580200249594567349254536700465838861947723449525931878135302;
    uint256 constant betax2  = 6111130475920923686639937386270568180181103764771058478544107476186376318501;
    uint256 constant betay1  = 15995197721870437302024082393815708987924515477129799119481071719510526789939;
    uint256 constant betay2  = 4770420941634129972648904911836465168874479247187271847625901682823072414577;
    uint256 constant gammax1 = 11559732032986387107991004021392285783925812861821192530917403151452391805634;
    uint256 constant gammax2 = 10857046999023057135944570762232829481370756359578518086990519993285655852781;
    uint256 constant gammay1 = 4082367875863433681332203403145435568316851327593401208105741076214120093531;
    uint256 constant gammay2 = 8495653923123431417604973247489272438418190587263600148770280649306958101930;
    uint256 constant deltax1 = 14452402770455592677329267808741698212247797663355006135288778047139627277523;
    uint256 constant deltax2 = 11418622415180411700374807141508529614743707597435296859858262133460980547433;
    uint256 constant deltay1 = 14671609144113014978537943864063059841560885589575534250048253800811564113148;
    uint256 constant deltay2 = 16153146707500156047362778147033752273385308339768231739918663780628155343905;

    
    uint256 constant IC0x = 2105189688193458903641581562259154663631773398224615492701846707257611299437;
    uint256 constant IC0y = 13662611295970221251291621981136150316412554102193130038102880896071549556776;
    
    uint256 constant IC1x = 2778257963402869154273928426006223997924625964142823312014056180140835806618;
    uint256 constant IC1y = 7796446700138391673615036521420780972313852374140658756308660466729015608229;
    
    uint256 constant IC2x = 12015199190378336584512284057104188228305159795424997751966307141985691892275;
    uint256 constant IC2y = 10792474252002831731474550004969177298601692202520715601563847174546232221191;
    
    uint256 constant IC3x = 4606541855822189702474866077487924959413267348898359370193741805703779857313;
    uint256 constant IC3y = 2032566877601778948301407750234128708745694950447560864761566427521864600384;
    
    uint256 constant IC4x = 18004566479556417460059527734853198875385619855742418421788974623019025684284;
    uint256 constant IC4y = 12784225473616766742798963110233500182782993922292290063412117288959856724774;
    
    uint256 constant IC5x = 2088570244084453899112511867298294403234503493221285749462985115723366293897;
    uint256 constant IC5y = 12278769138887031422239189171321034771705658058829350744781651442572730513064;
    
    uint256 constant IC6x = 19039296214085485170782940630684573124375728710605607348311754668119455522120;
    uint256 constant IC6y = 15502873423108783495126337727997767780832410668224477232922572453212305487634;
    
    uint256 constant IC7x = 9769595540015858036337887958064612800419530528645770033013879894263880582668;
    uint256 constant IC7y = 10496444118688552467867136211807418050918072988644102144343392300167271316891;
    
    uint256 constant IC8x = 14468189836711552912100483482153049260670493363473325834317203686597223193088;
    uint256 constant IC8y = 12092747875356698448798576311687549259579333455501164863172493970459024932511;
    
    uint256 constant IC9x = 9905646316101624967192893104243190368676473963938880095801577190676569816561;
    uint256 constant IC9y = 3754101036429003880830231740483049686653553484440959235197508598228440565634;
    
    uint256 constant IC10x = 15271125246576654351818745915926109950392623625971686613159213337272464547387;
    uint256 constant IC10y = 11444486356503420553080403276740095855428178600369063872686541378593809723191;
    
    uint256 constant IC11x = 21505036636024429989102458489228726416497141164902293033648570759301348022120;
    uint256 constant IC11y = 17903009778441472752436861710825160201197549122391150355214002424754141790968;
    
    uint256 constant IC12x = 18631824591606664002433921085210560547317833171000330571951035394442902934045;
    uint256 constant IC12y = 1013930072332560401791240099462386281467961110435392485336654002792830924174;
    
    uint256 constant IC13x = 4765889961890127313786902239503912941867189916258365483738247096286965970433;
    uint256 constant IC13y = 4990784241237705487136678868267164224314947625345071902801175195380650057620;
    
    uint256 constant IC14x = 13705557395238409746510604501488984556525676034921558226794883748773982761458;
    uint256 constant IC14y = 9756462302744262014918603004536890433672282285019223762892158254933951528666;
    
    uint256 constant IC15x = 20423041220164621738771958315379563688129273265591398981529469260764680487570;
    uint256 constant IC15y = 15369909157118252159631327640396635371624605737806615375422268617404679427783;
    
    uint256 constant IC16x = 512369110274136133539891180416956657055309263494020948974405373205555250557;
    uint256 constant IC16y = 9517643014248602942350206925495547372313926658255582023797172251902284565240;
    
    uint256 constant IC17x = 16324836394336924596338463302735145383799265534890711649073827489847876052986;
    uint256 constant IC17y = 4680194253621412110100784922446671521229803830210863537691772497362691596078;
    
    uint256 constant IC18x = 11137218712209337783724736777588174059309038573002553366004745106409627455153;
    uint256 constant IC18y = 19803891931895048532781769686154212504765943047357921699397175276909712917222;
    
    uint256 constant IC19x = 18235946928509217317316974645164753303962416010100620776006690636161289357781;
    uint256 constant IC19y = 19059519507345900929421594216939227627807213016664415654710609721885469171647;
    
    uint256 constant IC20x = 14400625638543534774225437432172499663146302264416028538825300697740743739877;
    uint256 constant IC20y = 3134976522751980868815083416690519835385673188333071213721244529251999309150;
    
    uint256 constant IC21x = 18583629471058590841054570054958524161050410362462034809650798886665164373811;
    uint256 constant IC21y = 9300652301141756530335344202620563158414117901913559418272621634425778446827;
    
    uint256 constant IC22x = 17569445435953575135975112295323198933943253191458485679869409336652019834806;
    uint256 constant IC22y = 4245946366454613157125404460281227162958643658407720136921797399382414334493;
    
    uint256 constant IC23x = 716175525788915693769469866970838248556549921140745937474721391199604174994;
    uint256 constant IC23y = 20205895203366630592687182771815214272973194128987541699452882103896519384535;
    
    uint256 constant IC24x = 1849555755339400060907281137930529777135031951338676797664655556398215795554;
    uint256 constant IC24y = 6951276016051910166526876581191858306277369696844547253081570022821805347938;
    
    uint256 constant IC25x = 15244972726927826275559352459294083396874158148521933795296214103031402371325;
    uint256 constant IC25y = 12640215705796241548671912475176665431375851909230601310113312389749093141161;
    
    uint256 constant IC26x = 1603730072367140008548744457229532738247372173535766860740264277135641744469;
    uint256 constant IC26y = 19747229912679308433379047861644564788018783248286326414100556965156184297474;
    
    uint256 constant IC27x = 12799536774189749104628407687863619705469713174268231370888813997313869075919;
    uint256 constant IC27y = 16639367340014530846597380634228660496031117155533186414322213755124574883290;
    
    uint256 constant IC28x = 11466437281699020124561711218515279620173840239182225998485761735788771544939;
    uint256 constant IC28y = 2176891849284880313092267434965367778442740384465893730142847735077787386953;
    
    uint256 constant IC29x = 12955066423329933846691445724334464846867907734526959765161751115957325547369;
    uint256 constant IC29y = 940973336821012183222739678997767574557103563210955800218459990192118202706;
    
    uint256 constant IC30x = 8862748631105122956112393749046619771172662656201063570369118551198176153038;
    uint256 constant IC30y = 17949714299555325439320385239935200279596888783137165928630943300172741744602;
    
    uint256 constant IC31x = 7187462140476351992070525230511835345772169544553794396644497728875039852587;
    uint256 constant IC31y = 13558127832653574716000030088954192335976351818824191430030861104222935120115;
    
    uint256 constant IC32x = 1291613845683604402944273419595006891801525959118914702066724222747140892526;
    uint256 constant IC32y = 8709904011446876444177536765818290027031369491980543781178311758074524085760;
    
    uint256 constant IC33x = 12879395034934090049145599752658576414328704276313684419497203645948565261127;
    uint256 constant IC33y = 10501592613332435815732379840790984659089931200167809282507884093272675810330;
    
    uint256 constant IC34x = 12426880342625564084271642303134140574264069278303752324776576901130693687709;
    uint256 constant IC34y = 15132325397139125066009568255851252957031011844013025159750721034348784832652;
    
    uint256 constant IC35x = 18787569470254026180252309658695937793972123904949823577125571294518390301627;
    uint256 constant IC35y = 480993432523262510035964103748099740952643674016358876103208840924135479217;
    
    uint256 constant IC36x = 18298533974753761375797577310784868067863977627099520306421449528505139185376;
    uint256 constant IC36y = 4865328209984535563269946599295986209649511873691275260048717181421829469332;
    
    uint256 constant IC37x = 17685264372909156128480354378120844805843811340996432955670259857984982785624;
    uint256 constant IC37y = 19335306151239474107010661918377452711236405850307339164180576332430575613250;
    
    uint256 constant IC38x = 20187266362924980419641621381866340309004258507165717826409760123588411614135;
    uint256 constant IC38y = 15255583682362247673181031244545512692963858442882216485413371200368879705387;
    
    uint256 constant IC39x = 5400741269842877821550217024838950194875493083782102973290423330938686426412;
    uint256 constant IC39y = 11271502683869383992268594053766380358752104960220288836915581440157661618370;
    
    uint256 constant IC40x = 14815754811098645550894971933847968130287365928299771331633333179315911874550;
    uint256 constant IC40y = 554854474077973086438236290486807567941927016913547047422795795155778283050;
    
    uint256 constant IC41x = 21662990308265135436765026133153777485203876563686757921720935855192938642867;
    uint256 constant IC41y = 20771107467991772864642958701718207649017020417614878121534553581614844149469;
    
    uint256 constant IC42x = 14290777950592947878152812570274491793952239768661840929440698089917624751946;
    uint256 constant IC42y = 10461776458827108154238948547367645059981530266086765271512847007569389911826;
    
    uint256 constant IC43x = 2840079259989515855519466240133547474120193494548099344386549208078385042173;
    uint256 constant IC43y = 5766622746586359266639772253058541361127968178037693053758949320162351860400;
    
    uint256 constant IC44x = 9948089024311396530542099031494365210922464107041190877883123917549057463697;
    uint256 constant IC44y = 20638451250189235419459623999668737467575185825488785924961406404302753551800;
    
    uint256 constant IC45x = 16910866164167171066407701088971155494451150463056918157741480605584745183897;
    uint256 constant IC45y = 16846310779672159450667482133480394281510805572975500535996222041196495162111;
    
    uint256 constant IC46x = 8445286107693706325344755960634074345671614318452857441011873602995655129314;
    uint256 constant IC46y = 7707374902167929163660177133881486988517919650576074429804497547567711501419;
    
 
    // Memory data
    uint16 constant pVk = 0;
    uint16 constant pPairing = 128;

    uint16 constant pLastMem = 896;

    function verifyProof(uint[2] calldata _pA, uint[2][2] calldata _pB, uint[2] calldata _pC, uint[46] calldata _pubSignals) public view returns (bool) {
        assembly {
            function checkField(v) {
                if iszero(lt(v, r)) {
                    mstore(0, 0)
                    return(0, 0x20)
                }
            }
            
            // G1 function to multiply a G1 value(x,y) to value in an address
            function g1_mulAccC(pR, x, y, s) {
                let success
                let mIn := mload(0x40)
                mstore(mIn, x)
                mstore(add(mIn, 32), y)
                mstore(add(mIn, 64), s)

                success := staticcall(sub(gas(), 2000), 7, mIn, 96, mIn, 64)

                if iszero(success) {
                    mstore(0, 0)
                    return(0, 0x20)
                }

                mstore(add(mIn, 64), mload(pR))
                mstore(add(mIn, 96), mload(add(pR, 32)))

                success := staticcall(sub(gas(), 2000), 6, mIn, 128, pR, 64)

                if iszero(success) {
                    mstore(0, 0)
                    return(0, 0x20)
                }
            }

            function checkPairing(pA, pB, pC, pubSignals, pMem) -> isOk {
                let _pPairing := add(pMem, pPairing)
                let _pVk := add(pMem, pVk)

                mstore(_pVk, IC0x)
                mstore(add(_pVk, 32), IC0y)

                // Compute the linear combination vk_x
                
                g1_mulAccC(_pVk, IC1x, IC1y, calldataload(add(pubSignals, 0)))
                
                g1_mulAccC(_pVk, IC2x, IC2y, calldataload(add(pubSignals, 32)))
                
                g1_mulAccC(_pVk, IC3x, IC3y, calldataload(add(pubSignals, 64)))
                
                g1_mulAccC(_pVk, IC4x, IC4y, calldataload(add(pubSignals, 96)))
                
                g1_mulAccC(_pVk, IC5x, IC5y, calldataload(add(pubSignals, 128)))
                
                g1_mulAccC(_pVk, IC6x, IC6y, calldataload(add(pubSignals, 160)))
                
                g1_mulAccC(_pVk, IC7x, IC7y, calldataload(add(pubSignals, 192)))
                
                g1_mulAccC(_pVk, IC8x, IC8y, calldataload(add(pubSignals, 224)))
                
                g1_mulAccC(_pVk, IC9x, IC9y, calldataload(add(pubSignals, 256)))
                
                g1_mulAccC(_pVk, IC10x, IC10y, calldataload(add(pubSignals, 288)))
                
                g1_mulAccC(_pVk, IC11x, IC11y, calldataload(add(pubSignals, 320)))
                
                g1_mulAccC(_pVk, IC12x, IC12y, calldataload(add(pubSignals, 352)))
                
                g1_mulAccC(_pVk, IC13x, IC13y, calldataload(add(pubSignals, 384)))
                
                g1_mulAccC(_pVk, IC14x, IC14y, calldataload(add(pubSignals, 416)))
                
                g1_mulAccC(_pVk, IC15x, IC15y, calldataload(add(pubSignals, 448)))
                
                g1_mulAccC(_pVk, IC16x, IC16y, calldataload(add(pubSignals, 480)))
                
                g1_mulAccC(_pVk, IC17x, IC17y, calldataload(add(pubSignals, 512)))
                
                g1_mulAccC(_pVk, IC18x, IC18y, calldataload(add(pubSignals, 544)))
                
                g1_mulAccC(_pVk, IC19x, IC19y, calldataload(add(pubSignals, 576)))
                
                g1_mulAccC(_pVk, IC20x, IC20y, calldataload(add(pubSignals, 608)))
                
                g1_mulAccC(_pVk, IC21x, IC21y, calldataload(add(pubSignals, 640)))
                
                g1_mulAccC(_pVk, IC22x, IC22y, calldataload(add(pubSignals, 672)))
                
                g1_mulAccC(_pVk, IC23x, IC23y, calldataload(add(pubSignals, 704)))
                
                g1_mulAccC(_pVk, IC24x, IC24y, calldataload(add(pubSignals, 736)))
                
                g1_mulAccC(_pVk, IC25x, IC25y, calldataload(add(pubSignals, 768)))
                
                g1_mulAccC(_pVk, IC26x, IC26y, calldataload(add(pubSignals, 800)))
                
                g1_mulAccC(_pVk, IC27x, IC27y, calldataload(add(pubSignals, 832)))
                
                g1_mulAccC(_pVk, IC28x, IC28y, calldataload(add(pubSignals, 864)))
                
                g1_mulAccC(_pVk, IC29x, IC29y, calldataload(add(pubSignals, 896)))
                
                g1_mulAccC(_pVk, IC30x, IC30y, calldataload(add(pubSignals, 928)))
                
                g1_mulAccC(_pVk, IC31x, IC31y, calldataload(add(pubSignals, 960)))
                
                g1_mulAccC(_pVk, IC32x, IC32y, calldataload(add(pubSignals, 992)))
                
                g1_mulAccC(_pVk, IC33x, IC33y, calldataload(add(pubSignals, 1024)))
                
                g1_mulAccC(_pVk, IC34x, IC34y, calldataload(add(pubSignals, 1056)))
                
                g1_mulAccC(_pVk, IC35x, IC35y, calldataload(add(pubSignals, 1088)))
                
                g1_mulAccC(_pVk, IC36x, IC36y, calldataload(add(pubSignals, 1120)))
                
                g1_mulAccC(_pVk, IC37x, IC37y, calldataload(add(pubSignals, 1152)))
                
                g1_mulAccC(_pVk, IC38x, IC38y, calldataload(add(pubSignals, 1184)))
                
                g1_mulAccC(_pVk, IC39x, IC39y, calldataload(add(pubSignals, 1216)))
                
                g1_mulAccC(_pVk, IC40x, IC40y, calldataload(add(pubSignals, 1248)))
                
                g1_mulAccC(_pVk, IC41x, IC41y, calldataload(add(pubSignals, 1280)))
                
                g1_mulAccC(_pVk, IC42x, IC42y, calldataload(add(pubSignals, 1312)))
                
                g1_mulAccC(_pVk, IC43x, IC43y, calldataload(add(pubSignals, 1344)))
                
                g1_mulAccC(_pVk, IC44x, IC44y, calldataload(add(pubSignals, 1376)))
                
                g1_mulAccC(_pVk, IC45x, IC45y, calldataload(add(pubSignals, 1408)))
                
                g1_mulAccC(_pVk, IC46x, IC46y, calldataload(add(pubSignals, 1440)))
                

                // -A
                mstore(_pPairing, calldataload(pA))
                mstore(add(_pPairing, 32), mod(sub(q, calldataload(add(pA, 32))), q))

                // B
                mstore(add(_pPairing, 64), calldataload(pB))
                mstore(add(_pPairing, 96), calldataload(add(pB, 32)))
                mstore(add(_pPairing, 128), calldataload(add(pB, 64)))
                mstore(add(_pPairing, 160), calldataload(add(pB, 96)))

                // alpha1
                mstore(add(_pPairing, 192), alphax)
                mstore(add(_pPairing, 224), alphay)

                // beta2
                mstore(add(_pPairing, 256), betax1)
                mstore(add(_pPairing, 288), betax2)
                mstore(add(_pPairing, 320), betay1)
                mstore(add(_pPairing, 352), betay2)

                // vk_x
                mstore(add(_pPairing, 384), mload(add(pMem, pVk)))
                mstore(add(_pPairing, 416), mload(add(pMem, add(pVk, 32))))


                // gamma2
                mstore(add(_pPairing, 448), gammax1)
                mstore(add(_pPairing, 480), gammax2)
                mstore(add(_pPairing, 512), gammay1)
                mstore(add(_pPairing, 544), gammay2)

                // C
                mstore(add(_pPairing, 576), calldataload(pC))
                mstore(add(_pPairing, 608), calldataload(add(pC, 32)))

                // delta2
                mstore(add(_pPairing, 640), deltax1)
                mstore(add(_pPairing, 672), deltax2)
                mstore(add(_pPairing, 704), deltay1)
                mstore(add(_pPairing, 736), deltay2)


                let success := staticcall(sub(gas(), 2000), 8, _pPairing, 768, _pPairing, 0x20)

                isOk := and(success, mload(_pPairing))
            }

            let pMem := mload(0x40)
            mstore(0x40, add(pMem, pLastMem))

            // Validate that all evaluations ∈ F
            
            checkField(calldataload(add(_pubSignals, 0)))
            
            checkField(calldataload(add(_pubSignals, 32)))
            
            checkField(calldataload(add(_pubSignals, 64)))
            
            checkField(calldataload(add(_pubSignals, 96)))
            
            checkField(calldataload(add(_pubSignals, 128)))
            
            checkField(calldataload(add(_pubSignals, 160)))
            
            checkField(calldataload(add(_pubSignals, 192)))
            
            checkField(calldataload(add(_pubSignals, 224)))
            
            checkField(calldataload(add(_pubSignals, 256)))
            
            checkField(calldataload(add(_pubSignals, 288)))
            
            checkField(calldataload(add(_pubSignals, 320)))
            
            checkField(calldataload(add(_pubSignals, 352)))
            
            checkField(calldataload(add(_pubSignals, 384)))
            
            checkField(calldataload(add(_pubSignals, 416)))
            
            checkField(calldataload(add(_pubSignals, 448)))
            
            checkField(calldataload(add(_pubSignals, 480)))
            
            checkField(calldataload(add(_pubSignals, 512)))
            
            checkField(calldataload(add(_pubSignals, 544)))
            
            checkField(calldataload(add(_pubSignals, 576)))
            
            checkField(calldataload(add(_pubSignals, 608)))
            
            checkField(calldataload(add(_pubSignals, 640)))
            
            checkField(calldataload(add(_pubSignals, 672)))
            
            checkField(calldataload(add(_pubSignals, 704)))
            
            checkField(calldataload(add(_pubSignals, 736)))
            
            checkField(calldataload(add(_pubSignals, 768)))
            
            checkField(calldataload(add(_pubSignals, 800)))
            
            checkField(calldataload(add(_pubSignals, 832)))
            
            checkField(calldataload(add(_pubSignals, 864)))
            
            checkField(calldataload(add(_pubSignals, 896)))
            
            checkField(calldataload(add(_pubSignals, 928)))
            
            checkField(calldataload(add(_pubSignals, 960)))
            
            checkField(calldataload(add(_pubSignals, 992)))
            
            checkField(calldataload(add(_pubSignals, 1024)))
            
            checkField(calldataload(add(_pubSignals, 1056)))
            
            checkField(calldataload(add(_pubSignals, 1088)))
            
            checkField(calldataload(add(_pubSignals, 1120)))
            
            checkField(calldataload(add(_pubSignals, 1152)))
            
            checkField(calldataload(add(_pubSignals, 1184)))
            
            checkField(calldataload(add(_pubSignals, 1216)))
            
            checkField(calldataload(add(_pubSignals, 1248)))
            
            checkField(calldataload(add(_pubSignals, 1280)))
            
            checkField(calldataload(add(_pubSignals, 1312)))
            
            checkField(calldataload(add(_pubSignals, 1344)))
            
            checkField(calldataload(add(_pubSignals, 1376)))
            
            checkField(calldataload(add(_pubSignals, 1408)))
            
            checkField(calldataload(add(_pubSignals, 1440)))
            

            // Validate all evaluations
            let isValid := checkPairing(_pA, _pB, _pC, _pubSignals, pMem)

            mstore(0, isValid)
             return(0, 0x20)
         }
     }
 }
